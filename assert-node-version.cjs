const actualMajor = Number(process.versions.node.split(".")[0]);

if (actualMajor !== 26) {
  console.error(
    `NETO C.O. requires Node.js 26.x. Current runtime: ${process.version}.`
  );
  process.exit(1);
}

console.log(`NETO C.O. build runtime confirmed: Node.js ${process.version}`);
