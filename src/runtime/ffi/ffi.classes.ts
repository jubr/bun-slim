import { define } from "../../codegen/class-definitions.ts";

export default [
  define({
    name: "FFI",
    standaloneStub: "bun:ffi is not available in this build (bun-slim)",
    stubCfg: "cfg_slim_ffi",
    construct: true,
    noConstructor: true,
    finalize: true,
    klass: {},
    proto: {
      close: {
        fn: "close",
        length: 0,
      },

      symbols: {
        cache: "symbolsValue",
        getter: "getSymbols",
      },
    },
    values: ["symbolsValue", "functionsValue"],
  }),
];
