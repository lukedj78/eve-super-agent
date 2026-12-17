const base = require("./base");
module.exports = {
  ...base,
  extends: [...base.extends, "next/core-web-vitals", "next/typescript"],
};
