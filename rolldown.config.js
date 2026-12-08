import { dts } from "rolldown-plugin-dts";

const input = "src/pagelock.ts";

const iife = {
    name: "window",
    format: "iife",
    extend: true,
    // Rolldown omits "use strict" by default, and the source is an ES module.
    strict: true,
    // With "extend", the exports object is the window itself:
    // Symbol.toStringTag would turn it into "[object Module]".
    generatedCode: {
        symbols: false
    },
    comments: false
};

export default [{
    input,
    output: [{
        file: "dist/pagelock.esm.js",
        format: "esm",
        comments: false
    }, {
        file: "dist/pagelock.esm.min.js",
        format: "esm",
        minify: true,
        comments: false
    }, {
        ...iife,
        file: "dist/pagelock.js"
    }, {
        ...iife,
        file: "dist/pagelock.min.js",
        minify: true
    }]
}, {
    input,
    output: {
        dir: "dist/types"
    },
    plugins: [
        dts({ dtsOnly: true })
    ]
}];
