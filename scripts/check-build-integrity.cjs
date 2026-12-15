const fs = require("node:fs");
const path = require("node:path");
const { builtinModules } = require("node:module");
const ts = require("typescript");

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const IGNORED_DIRECTORIES = new Set([".git", ".next", ".vercel", "node_modules", "out", "coverage"]);
const ASSET_EXTENSIONS = /\.(?:css|scss|sass|less|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot)$/i;
const BUILTINS = new Set(builtinModules.flatMap((name) => [name, `node:${name}`]));

function isInside(parent, target) {
  const relative = path.relative(parent, target);
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

function walkSourceFiles(directory, results = []) {
  if (!fs.existsSync(directory)) return results;

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!IGNORED_DIRECTORIES.has(entry.name)) walkSourceFiles(fullPath, results);
      continue;
    }

    if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      results.push(fullPath);
    }
  }

  return results;
}

function collectModuleSpecifiers(sourceFile) {
  const modules = [];
  const add = (specifier, node) => {
    if (typeof specifier === "string" && specifier.length > 0) {
      modules.push({ specifier, line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1 });
    }
  };

  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) {
        add(node.moduleSpecifier.text, node.moduleSpecifier);
      }
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      const expression = node.moduleReference.expression;
      if (expression && ts.isStringLiteralLike(expression)) add(expression.text, expression);
    } else if (ts.isCallExpression(node) && node.arguments.length > 0) {
      const firstArgument = node.arguments[0];
      const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire = ts.isIdentifier(node.expression) && node.expression.text === "require";
      if ((isDynamicImport || isRequire) && ts.isStringLiteralLike(firstArgument)) {
        add(firstArgument.text, firstArgument);
      }
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteralLike(node.argument.literal)) {
      add(node.argument.literal.text, node.argument.literal);
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return modules;
}

function packageNameFromSpecifier(specifier) {
  if (specifier.startsWith("@/")) return null;
  if (specifier.startsWith("#")) return null;
  if (specifier.startsWith(".") || specifier.startsWith("/") || specifier.startsWith("\\")) return null;
  if (/^[A-Za-z]:[\\/]/.test(specifier)) return null;

  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

function readTypeScriptOptions(root) {
  const configPath = ts.findConfigFile(root, ts.sys.fileExists, "tsconfig.json");
  if (!configPath) throw new Error("No se encontró tsconfig.json; no es posible validar la resolución de módulos.");

  const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
  if (configFile.error) {
    throw new Error(ts.flattenDiagnosticMessageText(configFile.error.messageText, "\n"));
  }

  const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, root, undefined, configPath);
  if (parsed.errors.length > 0) {
    const message = parsed.errors.map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n")).join("\n");
    throw new Error(`No se pudo interpretar tsconfig.json:\n${message}`);
  }
  return parsed.options;
}

function inspectProject(root, options = {}) {
  const manifestPath = path.join(root, "package.json");
  if (!fs.existsSync(manifestPath)) throw new Error(`No se encontró package.json en ${root}`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const declaredDependencies = new Set([
    ...Object.keys(manifest.dependencies || {}),
    ...Object.keys(manifest.devDependencies || {}),
    ...Object.keys(manifest.optionalDependencies || {}),
    ...Object.keys(manifest.peerDependencies || {}),
  ]);
  const compilerOptions = readTypeScriptOptions(root);
  const files = walkSourceFiles(root);
  const failures = [];
  let importsScanned = 0;

  for (const filePath of files) {
    const sourceText = fs.readFileSync(filePath, "utf8");
    const extension = path.extname(filePath).toLowerCase();
    const scriptKind = extension === ".tsx" ? ts.ScriptKind.TSX
      : extension === ".jsx" ? ts.ScriptKind.JSX
        : extension === ".js" || extension === ".mjs" || extension === ".cjs" ? ts.ScriptKind.JS
          : ts.ScriptKind.TS;
    const sourceFile = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.Latest, true, scriptKind);
    const moduleRefs = collectModuleSpecifiers(sourceFile);

    for (const ref of moduleRefs) {
      importsScanned += 1;
      const { specifier, line } = ref;
      if (BUILTINS.has(specifier)) continue;

      const resolution = ts.resolveModuleName(specifier, filePath, compilerOptions, ts.sys).resolvedModule;
      const resolvedPath = resolution ? path.resolve(resolution.resolvedFileName) : null;

      if (resolvedPath && isInside(root, resolvedPath) && !resolvedPath.includes(`${path.sep}node_modules${path.sep}`)) {
        continue;
      }

      const packageName = packageNameFromSpecifier(specifier);
      if (packageName) {
        if (!declaredDependencies.has(packageName)) {
          failures.push(`${path.relative(root, filePath)}:${line} importa "${specifier}", pero "${packageName}" no está declarado en package.json.`);
          continue;
        }

        if (options.manifestOnly) continue;

        // TS does not resolve loader-managed style assets. Their package declaration is
        // still enforced, while Next/Webpack performs the final asset resolution.
        if (ASSET_EXTENSIONS.test(specifier)) {
          const packageDirectory = path.join(root, "node_modules", packageName);
          if (!fs.existsSync(packageDirectory)) {
            failures.push(`${path.relative(root, filePath)}:${line} depende de "${specifier}", pero no está instalado "${packageName}".`);
          }
          continue;
        }

        if (!resolvedPath) {
          failures.push(`${path.relative(root, filePath)}:${line} importa "${specifier}", pero TypeScript no puede resolver el módulo instalado "${packageName}".`);
          continue;
        }

        try {
          require.resolve(specifier, { paths: [root] });
        } catch {
          failures.push(`${path.relative(root, filePath)}:${line} importa "${specifier}", pero Node.js no puede resolver el paquete instalado "${packageName}".`);
        }
        continue;
      }

      // Relative CSS/assets are handled by Next.js' bundler and do not have TS declarations.
      if (ASSET_EXTENSIONS.test(specifier)) {
        const assetPath = path.resolve(path.dirname(filePath), specifier);
        if (fs.existsSync(assetPath)) continue;
      }

      if (!resolvedPath) {
        failures.push(`${path.relative(root, filePath)}:${line} tiene una importación sin resolver: "${specifier}".`);
      }
    }
  }

  return { filesScanned: files.length, importsScanned, failures };
}

function main() {
  const root = path.resolve(__dirname, "..");
  const manifestOnly = process.argv.includes("--manifest-only");
  const result = inspectProject(root, { manifestOnly });

  if (result.failures.length > 0) {
    console.error("NETO C.O. build-integrity check FAILED:");
    for (const failure of result.failures) console.error(`- ${failure}`);
    process.exit(1);
  }

  const mode = manifestOnly ? "manifest-only" : "installed-module resolution";
  console.log(`NETO C.O. build-integrity check PASSED (${mode}): ${result.filesScanned} source files and ${result.importsScanned} static imports checked.`);
  if (!manifestOnly) {
    const commit = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || "local";
    const branch = process.env.VERCEL_GIT_COMMIT_REF || process.env.GITHUB_REF_NAME || "local";
    console.log(`Build source: ${branch} @ ${commit}`);
  }
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

module.exports = { collectModuleSpecifiers, inspectProject, packageNameFromSpecifier, walkSourceFiles };
