
const fs = require("node:fs");
const path = require("node:path");

// Only create directories inside the backend folder.
const root = path.join(__dirname, "backend");

const folders = [
  "drizzle/migrations",
  "drizzle/meta",

  "src/config",

  "src/core/auth",
  "src/core/database/schema",
  "src/core/errors",
  "src/core/middleware",
  "src/core/storage",
  "src/core/utils",

  "src/modules/dashboard",

  "src/modules/store/products",
  "src/modules/store/stock",
  "src/modules/store/purchases",
  "src/modules/store/sales",
  "src/modules/store/suppliers",
  "src/modules/store/customers",
  "src/modules/store/khata",

  "src/modules/aarat/farmers",
  "src/modules/aarat/purchases",
  "src/modules/aarat/commodities",
  "src/modules/aarat/stock",
  "src/modules/aarat/sales",
  "src/modules/aarat/khata",

  "src/shared/pagination",
  "src/shared/numbering",
  "src/shared/money",
  "src/shared/types",

  "src/routes",

  "tests/unit",
  "tests/integration",
  "tests/fixtures",

  "scripts",
];

fs.mkdirSync(root, { recursive: true });

for (const folder of folders) {
  const target = path.resolve(root, folder);

  // Prevent creating anything outside backend.
  if (!target.startsWith(root + path.sep)) {
    throw new Error(`Invalid backend path: ${folder}`);
  }

  fs.mkdirSync(target, { recursive: true });
}

console.log("Backend folder structure created.");
console.log("Frontend directory was not touched.");
console.log(`Location: ${root}`);