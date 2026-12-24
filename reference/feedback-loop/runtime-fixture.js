"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/core.js
  // @__NO_SIDE_EFFECTS__
  function $constructor(name, initializer3, params) {
    function init(inst, def) {
      var _a;
      Object.defineProperty(inst, "_zod", {
        value: inst._zod ?? {},
        enumerable: false
      });
      (_a = inst._zod).traits ?? (_a.traits = /* @__PURE__ */ new Set());
      inst._zod.traits.add(name);
      initializer3(inst, def);
      for (const k in _.prototype) {
        if (!(k in inst))
          Object.defineProperty(inst, k, { value: _.prototype[k].bind(inst) });
      }
      inst._zod.constr = _;
      inst._zod.def = def;
    }
    const Parent = params?.Parent ?? Object;
    class Definition extends Parent {
    }
    Object.defineProperty(Definition, "name", { value: name });
    function _(def) {
      var _a;
      const inst = params?.Parent ? new Definition() : this;
      init(inst, def);
      (_a = inst._zod).deferred ?? (_a.deferred = []);
      for (const fn of inst._zod.deferred) {
        fn();
      }
      return inst;
    }
    Object.defineProperty(_, "init", { value: init });
    Object.defineProperty(_, Symbol.hasInstance, {
      value: (inst) => {
        if (params?.Parent && inst instanceof params.Parent)
          return true;
        return inst?._zod?.traits?.has(name);
      }
    });
    Object.defineProperty(_, "name", { value: name });
    return _;
  }
  function config(newConfig) {
    if (newConfig)
      Object.assign(globalConfig, newConfig);
    return globalConfig;
  }
  var NEVER, $brand, $ZodAsyncError, globalConfig;
  var init_core = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/core.js"() {
      NEVER = Object.freeze({
        status: "aborted"
      });
      $brand = /* @__PURE__ */ Symbol("zod_brand");
      $ZodAsyncError = class extends Error {
        constructor() {
          super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
        }
      };
      globalConfig = {};
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/util.js
  var util_exports = {};
  __export(util_exports, {
    BIGINT_FORMAT_RANGES: () => BIGINT_FORMAT_RANGES,
    Class: () => Class,
    NUMBER_FORMAT_RANGES: () => NUMBER_FORMAT_RANGES,
    aborted: () => aborted,
    allowsEval: () => allowsEval,
    assert: () => assert,
    assertEqual: () => assertEqual,
    assertIs: () => assertIs,
    assertNever: () => assertNever,
    assertNotEqual: () => assertNotEqual,
    assignProp: () => assignProp,
    cached: () => cached,
    captureStackTrace: () => captureStackTrace,
    cleanEnum: () => cleanEnum,
    cleanRegex: () => cleanRegex,
    clone: () => clone,
    createTransparentProxy: () => createTransparentProxy,
    defineLazy: () => defineLazy,
    esc: () => esc,
    escapeRegex: () => escapeRegex,
    extend: () => extend,
    finalizeIssue: () => finalizeIssue,
    floatSafeRemainder: () => floatSafeRemainder,
    getElementAtPath: () => getElementAtPath,
    getEnumValues: () => getEnumValues,
    getLengthableOrigin: () => getLengthableOrigin,
    getParsedType: () => getParsedType,
    getSizableOrigin: () => getSizableOrigin,
    isObject: () => isObject,
    isPlainObject: () => isPlainObject,
    issue: () => issue,
    joinValues: () => joinValues,
    jsonStringifyReplacer: () => jsonStringifyReplacer,
    merge: () => merge,
    normalizeParams: () => normalizeParams,
    nullish: () => nullish,
    numKeys: () => numKeys,
    omit: () => omit,
    optionalKeys: () => optionalKeys,
    partial: () => partial,
    pick: () => pick,
    prefixIssues: () => prefixIssues,
    primitiveTypes: () => primitiveTypes,
    promiseAllObject: () => promiseAllObject,
    propertyKeyTypes: () => propertyKeyTypes,
    randomString: () => randomString,
    required: () => required,
    stringifyPrimitive: () => stringifyPrimitive,
    unwrapMessage: () => unwrapMessage
  });
  function assertEqual(val) {
    return val;
  }
  function assertNotEqual(val) {
    return val;
  }
  function assertIs(_arg) {
  }
  function assertNever(_x) {
    throw new Error();
  }
  function assert(_) {
  }
  function getEnumValues(entries) {
    const numericValues = Object.values(entries).filter((v) => typeof v === "number");
    const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
    return values;
  }
  function joinValues(array2, separator = "|") {
    return array2.map((val) => stringifyPrimitive(val)).join(separator);
  }
  function jsonStringifyReplacer(_, value) {
    if (typeof value === "bigint")
      return value.toString();
    return value;
  }
  function cached(getter) {
    const set2 = false;
    return {
      get value() {
        if (!set2) {
          const value = getter();
          Object.defineProperty(this, "value", { value });
          return value;
        }
        throw new Error("cached value already set");
      }
    };
  }
  function nullish(input) {
    return input === null || input === void 0;
  }
  function cleanRegex(source) {
    const start = source.startsWith("^") ? 1 : 0;
    const end = source.endsWith("$") ? source.length - 1 : source.length;
    return source.slice(start, end);
  }
  function floatSafeRemainder(val, step) {
    const valDecCount = (val.toString().split(".")[1] || "").length;
    const stepDecCount = (step.toString().split(".")[1] || "").length;
    const decCount = valDecCount > stepDecCount ? valDecCount : stepDecCount;
    const valInt = Number.parseInt(val.toFixed(decCount).replace(".", ""));
    const stepInt = Number.parseInt(step.toFixed(decCount).replace(".", ""));
    return valInt % stepInt / 10 ** decCount;
  }
  function defineLazy(object2, key, getter) {
    const set2 = false;
    Object.defineProperty(object2, key, {
      get() {
        if (!set2) {
          const value = getter();
          object2[key] = value;
          return value;
        }
        throw new Error("cached value already set");
      },
      set(v) {
        Object.defineProperty(object2, key, {
          value: v
          // configurable: true,
        });
      },
      configurable: true
    });
  }
  function assignProp(target, prop, value) {
    Object.defineProperty(target, prop, {
      value,
      writable: true,
      enumerable: true,
      configurable: true
    });
  }
  function getElementAtPath(obj, path) {
    if (!path)
      return obj;
    return path.reduce((acc, key) => acc?.[key], obj);
  }
  function promiseAllObject(promisesObj) {
    const keys = Object.keys(promisesObj);
    const promises = keys.map((key) => promisesObj[key]);
    return Promise.all(promises).then((results) => {
      const resolvedObj = {};
      for (let i = 0; i < keys.length; i++) {
        resolvedObj[keys[i]] = results[i];
      }
      return resolvedObj;
    });
  }
  function randomString(length = 10) {
    const chars = "abcdefghijklmnopqrstuvwxyz";
    let str = "";
    for (let i = 0; i < length; i++) {
      str += chars[Math.floor(Math.random() * chars.length)];
    }
    return str;
  }
  function esc(str) {
    return JSON.stringify(str);
  }
  function isObject(data) {
    return typeof data === "object" && data !== null && !Array.isArray(data);
  }
  function isPlainObject(o) {
    if (isObject(o) === false)
      return false;
    const ctor = o.constructor;
    if (ctor === void 0)
      return true;
    const prot = ctor.prototype;
    if (isObject(prot) === false)
      return false;
    if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
      return false;
    }
    return true;
  }
  function numKeys(data) {
    let keyCount = 0;
    for (const key in data) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        keyCount++;
      }
    }
    return keyCount;
  }
  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function clone(inst, def, params) {
    const cl = new inst._zod.constr(def ?? inst._zod.def);
    if (!def || params?.parent)
      cl._zod.parent = inst;
    return cl;
  }
  function normalizeParams(_params) {
    const params = _params;
    if (!params)
      return {};
    if (typeof params === "string")
      return { error: () => params };
    if (params?.message !== void 0) {
      if (params?.error !== void 0)
        throw new Error("Cannot specify both `message` and `error` params");
      params.error = params.message;
    }
    delete params.message;
    if (typeof params.error === "string")
      return { ...params, error: () => params.error };
    return params;
  }
  function createTransparentProxy(getter) {
    let target;
    return new Proxy({}, {
      get(_, prop, receiver) {
        target ?? (target = getter());
        return Reflect.get(target, prop, receiver);
      },
      set(_, prop, value, receiver) {
        target ?? (target = getter());
        return Reflect.set(target, prop, value, receiver);
      },
      has(_, prop) {
        target ?? (target = getter());
        return Reflect.has(target, prop);
      },
      deleteProperty(_, prop) {
        target ?? (target = getter());
        return Reflect.deleteProperty(target, prop);
      },
      ownKeys(_) {
        target ?? (target = getter());
        return Reflect.ownKeys(target);
      },
      getOwnPropertyDescriptor(_, prop) {
        target ?? (target = getter());
        return Reflect.getOwnPropertyDescriptor(target, prop);
      },
      defineProperty(_, prop, descriptor) {
        target ?? (target = getter());
        return Reflect.defineProperty(target, prop, descriptor);
      }
    });
  }
  function stringifyPrimitive(value) {
    if (typeof value === "bigint")
      return value.toString() + "n";
    if (typeof value === "string")
      return `"${value}"`;
    return `${value}`;
  }
  function optionalKeys(shape) {
    return Object.keys(shape).filter((k) => {
      return shape[k]._zod.optin === "optional" && shape[k]._zod.optout === "optional";
    });
  }
  function pick(schema, mask) {
    const newShape = {};
    const currDef = schema._zod.def;
    for (const key in mask) {
      if (!(key in currDef.shape)) {
        throw new Error(`Unrecognized key: "${key}"`);
      }
      if (!mask[key])
        continue;
      newShape[key] = currDef.shape[key];
    }
    return clone(schema, {
      ...schema._zod.def,
      shape: newShape,
      checks: []
    });
  }
  function omit(schema, mask) {
    const newShape = { ...schema._zod.def.shape };
    const currDef = schema._zod.def;
    for (const key in mask) {
      if (!(key in currDef.shape)) {
        throw new Error(`Unrecognized key: "${key}"`);
      }
      if (!mask[key])
        continue;
      delete newShape[key];
    }
    return clone(schema, {
      ...schema._zod.def,
      shape: newShape,
      checks: []
    });
  }
  function extend(schema, shape) {
    if (!isPlainObject(shape)) {
      throw new Error("Invalid input to extend: expected a plain object");
    }
    const def = {
      ...schema._zod.def,
      get shape() {
        const _shape = { ...schema._zod.def.shape, ...shape };
        assignProp(this, "shape", _shape);
        return _shape;
      },
      checks: []
      // delete existing checks
    };
    return clone(schema, def);
  }
  function merge(a, b) {
    return clone(a, {
      ...a._zod.def,
      get shape() {
        const _shape = { ...a._zod.def.shape, ...b._zod.def.shape };
        assignProp(this, "shape", _shape);
        return _shape;
      },
      catchall: b._zod.def.catchall,
      checks: []
      // delete existing checks
    });
  }
  function partial(Class2, schema, mask) {
    const oldShape = schema._zod.def.shape;
    const shape = { ...oldShape };
    if (mask) {
      for (const key in mask) {
        if (!(key in oldShape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        shape[key] = Class2 ? new Class2({
          type: "optional",
          innerType: oldShape[key]
        }) : oldShape[key];
      }
    } else {
      for (const key in oldShape) {
        shape[key] = Class2 ? new Class2({
          type: "optional",
          innerType: oldShape[key]
        }) : oldShape[key];
      }
    }
    return clone(schema, {
      ...schema._zod.def,
      shape,
      checks: []
    });
  }
  function required(Class2, schema, mask) {
    const oldShape = schema._zod.def.shape;
    const shape = { ...oldShape };
    if (mask) {
      for (const key in mask) {
        if (!(key in shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        shape[key] = new Class2({
          type: "nonoptional",
          innerType: oldShape[key]
        });
      }
    } else {
      for (const key in oldShape) {
        shape[key] = new Class2({
          type: "nonoptional",
          innerType: oldShape[key]
        });
      }
    }
    return clone(schema, {
      ...schema._zod.def,
      shape,
      // optional: [],
      checks: []
    });
  }
  function aborted(x, startIndex = 0) {
    for (let i = startIndex; i < x.issues.length; i++) {
      if (x.issues[i]?.continue !== true)
        return true;
    }
    return false;
  }
  function prefixIssues(path, issues) {
    return issues.map((iss) => {
      var _a;
      (_a = iss).path ?? (_a.path = []);
      iss.path.unshift(path);
      return iss;
    });
  }
  function unwrapMessage(message) {
    return typeof message === "string" ? message : message?.message;
  }
  function finalizeIssue(iss, ctx, config2) {
    const full = { ...iss, path: iss.path ?? [] };
    if (!iss.message) {
      const message = unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config2.customError?.(iss)) ?? unwrapMessage(config2.localeError?.(iss)) ?? "Invalid input";
      full.message = message;
    }
    delete full.inst;
    delete full.continue;
    if (!ctx?.reportInput) {
      delete full.input;
    }
    return full;
  }
  function getSizableOrigin(input) {
    if (input instanceof Set)
      return "set";
    if (input instanceof Map)
      return "map";
    if (input instanceof File)
      return "file";
    return "unknown";
  }
  function getLengthableOrigin(input) {
    if (Array.isArray(input))
      return "array";
    if (typeof input === "string")
      return "string";
    return "unknown";
  }
  function issue(...args) {
    const [iss, input, inst] = args;
    if (typeof iss === "string") {
      return {
        message: iss,
        code: "custom",
        input,
        inst
      };
    }
    return { ...iss };
  }
  function cleanEnum(obj) {
    return Object.entries(obj).filter(([k, _]) => {
      return Number.isNaN(Number.parseInt(k, 10));
    }).map((el) => el[1]);
  }
  var captureStackTrace, allowsEval, getParsedType, propertyKeyTypes, primitiveTypes, NUMBER_FORMAT_RANGES, BIGINT_FORMAT_RANGES, Class;
  var init_util = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/util.js"() {
      captureStackTrace = Error.captureStackTrace ? Error.captureStackTrace : (..._args) => {
      };
      allowsEval = cached(() => {
        if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
          return false;
        }
        try {
          const F = Function;
          new F("");
          return true;
        } catch (_) {
          return false;
        }
      });
      getParsedType = (data) => {
        const t = typeof data;
        switch (t) {
          case "undefined":
            return "undefined";
          case "string":
            return "string";
          case "number":
            return Number.isNaN(data) ? "nan" : "number";
          case "boolean":
            return "boolean";
          case "function":
            return "function";
          case "bigint":
            return "bigint";
          case "symbol":
            return "symbol";
          case "object":
            if (Array.isArray(data)) {
              return "array";
            }
            if (data === null) {
              return "null";
            }
            if (data.then && typeof data.then === "function" && data.catch && typeof data.catch === "function") {
              return "promise";
            }
            if (typeof Map !== "undefined" && data instanceof Map) {
              return "map";
            }
            if (typeof Set !== "undefined" && data instanceof Set) {
              return "set";
            }
            if (typeof Date !== "undefined" && data instanceof Date) {
              return "date";
            }
            if (typeof File !== "undefined" && data instanceof File) {
              return "file";
            }
            return "object";
          default:
            throw new Error(`Unknown data type: ${t}`);
        }
      };
      propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
      primitiveTypes = /* @__PURE__ */ new Set(["string", "number", "bigint", "boolean", "symbol", "undefined"]);
      NUMBER_FORMAT_RANGES = {
        safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
        int32: [-2147483648, 2147483647],
        uint32: [0, 4294967295],
        float32: [-34028234663852886e22, 34028234663852886e22],
        float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
      };
      BIGINT_FORMAT_RANGES = {
        int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
        uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
      };
      Class = class {
        constructor(..._args) {
        }
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/errors.js
  function flattenError(error40, mapper = (issue2) => issue2.message) {
    const fieldErrors = {};
    const formErrors = [];
    for (const sub of error40.issues) {
      if (sub.path.length > 0) {
        fieldErrors[sub.path[0]] = fieldErrors[sub.path[0]] || [];
        fieldErrors[sub.path[0]].push(mapper(sub));
      } else {
        formErrors.push(mapper(sub));
      }
    }
    return { formErrors, fieldErrors };
  }
  function formatError(error40, _mapper) {
    const mapper = _mapper || function(issue2) {
      return issue2.message;
    };
    const fieldErrors = { _errors: [] };
    const processError = (error41) => {
      for (const issue2 of error41.issues) {
        if (issue2.code === "invalid_union" && issue2.errors.length) {
          issue2.errors.map((issues) => processError({ issues }));
        } else if (issue2.code === "invalid_key") {
          processError({ issues: issue2.issues });
        } else if (issue2.code === "invalid_element") {
          processError({ issues: issue2.issues });
        } else if (issue2.path.length === 0) {
          fieldErrors._errors.push(mapper(issue2));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < issue2.path.length) {
            const el = issue2.path[i];
            const terminal = i === issue2.path.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue2));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    };
    processError(error40);
    return fieldErrors;
  }
  function treeifyError(error40, _mapper) {
    const mapper = _mapper || function(issue2) {
      return issue2.message;
    };
    const result2 = { errors: [] };
    const processError = (error41, path = []) => {
      var _a, _b;
      for (const issue2 of error41.issues) {
        if (issue2.code === "invalid_union" && issue2.errors.length) {
          issue2.errors.map((issues) => processError({ issues }, issue2.path));
        } else if (issue2.code === "invalid_key") {
          processError({ issues: issue2.issues }, issue2.path);
        } else if (issue2.code === "invalid_element") {
          processError({ issues: issue2.issues }, issue2.path);
        } else {
          const fullpath = [...path, ...issue2.path];
          if (fullpath.length === 0) {
            result2.errors.push(mapper(issue2));
            continue;
          }
          let curr = result2;
          let i = 0;
          while (i < fullpath.length) {
            const el = fullpath[i];
            const terminal = i === fullpath.length - 1;
            if (typeof el === "string") {
              curr.properties ?? (curr.properties = {});
              (_a = curr.properties)[el] ?? (_a[el] = { errors: [] });
              curr = curr.properties[el];
            } else {
              curr.items ?? (curr.items = []);
              (_b = curr.items)[el] ?? (_b[el] = { errors: [] });
              curr = curr.items[el];
            }
            if (terminal) {
              curr.errors.push(mapper(issue2));
            }
            i++;
          }
        }
      }
    };
    processError(error40);
    return result2;
  }
  function toDotPath(path) {
    const segs = [];
    for (const seg of path) {
      if (typeof seg === "number")
        segs.push(`[${seg}]`);
      else if (typeof seg === "symbol")
        segs.push(`[${JSON.stringify(String(seg))}]`);
      else if (/[^\w$]/.test(seg))
        segs.push(`[${JSON.stringify(seg)}]`);
      else {
        if (segs.length)
          segs.push(".");
        segs.push(seg);
      }
    }
    return segs.join("");
  }
  function prettifyError(error40) {
    const lines = [];
    const issues = [...error40.issues].sort((a, b) => a.path.length - b.path.length);
    for (const issue2 of issues) {
      lines.push(`\u2716 ${issue2.message}`);
      if (issue2.path?.length)
        lines.push(`  \u2192 at ${toDotPath(issue2.path)}`);
    }
    return lines.join("\n");
  }
  var initializer, $ZodError, $ZodRealError;
  var init_errors = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/errors.js"() {
      init_core();
      init_util();
      initializer = (inst, def) => {
        inst.name = "$ZodError";
        Object.defineProperty(inst, "_zod", {
          value: inst._zod,
          enumerable: false
        });
        Object.defineProperty(inst, "issues", {
          value: def,
          enumerable: false
        });
        Object.defineProperty(inst, "message", {
          get() {
            return JSON.stringify(def, jsonStringifyReplacer, 2);
          },
          enumerable: true
          // configurable: false,
        });
        Object.defineProperty(inst, "toString", {
          value: () => inst.message,
          enumerable: false
        });
      };
      $ZodError = $constructor("$ZodError", initializer);
      $ZodRealError = $constructor("$ZodError", initializer, { Parent: Error });
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/parse.js
  var _parse, parse, _parseAsync, parseAsync, _safeParse, safeParse, _safeParseAsync, safeParseAsync;
  var init_parse = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/parse.js"() {
      init_core();
      init_errors();
      init_util();
      _parse = (_Err) => (schema, value, _ctx, _params) => {
        const ctx = _ctx ? Object.assign(_ctx, { async: false }) : { async: false };
        const result2 = schema._zod.run({ value, issues: [] }, ctx);
        if (result2 instanceof Promise) {
          throw new $ZodAsyncError();
        }
        if (result2.issues.length) {
          const e = new (_params?.Err ?? _Err)(result2.issues.map((iss) => finalizeIssue(iss, ctx, config())));
          captureStackTrace(e, _params?.callee);
          throw e;
        }
        return result2.value;
      };
      parse = /* @__PURE__ */ _parse($ZodRealError);
      _parseAsync = (_Err) => async (schema, value, _ctx, params) => {
        const ctx = _ctx ? Object.assign(_ctx, { async: true }) : { async: true };
        let result2 = schema._zod.run({ value, issues: [] }, ctx);
        if (result2 instanceof Promise)
          result2 = await result2;
        if (result2.issues.length) {
          const e = new (params?.Err ?? _Err)(result2.issues.map((iss) => finalizeIssue(iss, ctx, config())));
          captureStackTrace(e, params?.callee);
          throw e;
        }
        return result2.value;
      };
      parseAsync = /* @__PURE__ */ _parseAsync($ZodRealError);
      _safeParse = (_Err) => (schema, value, _ctx) => {
        const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
        const result2 = schema._zod.run({ value, issues: [] }, ctx);
        if (result2 instanceof Promise) {
          throw new $ZodAsyncError();
        }
        return result2.issues.length ? {
          success: false,
          error: new (_Err ?? $ZodError)(result2.issues.map((iss) => finalizeIssue(iss, ctx, config())))
        } : { success: true, data: result2.value };
      };
      safeParse = /* @__PURE__ */ _safeParse($ZodRealError);
      _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
        const ctx = _ctx ? Object.assign(_ctx, { async: true }) : { async: true };
        let result2 = schema._zod.run({ value, issues: [] }, ctx);
        if (result2 instanceof Promise)
          result2 = await result2;
        return result2.issues.length ? {
          success: false,
          error: new _Err(result2.issues.map((iss) => finalizeIssue(iss, ctx, config())))
        } : { success: true, data: result2.value };
      };
      safeParseAsync = /* @__PURE__ */ _safeParseAsync($ZodRealError);
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/regexes.js
  var regexes_exports = {};
  __export(regexes_exports, {
    _emoji: () => _emoji,
    base64: () => base64,
    base64url: () => base64url,
    bigint: () => bigint,
    boolean: () => boolean,
    browserEmail: () => browserEmail,
    cidrv4: () => cidrv4,
    cidrv6: () => cidrv6,
    cuid: () => cuid,
    cuid2: () => cuid2,
    date: () => date,
    datetime: () => datetime,
    domain: () => domain,
    duration: () => duration,
    e164: () => e164,
    email: () => email,
    emoji: () => emoji,
    extendedDuration: () => extendedDuration,
    guid: () => guid,
    hostname: () => hostname,
    html5Email: () => html5Email,
    integer: () => integer,
    ipv4: () => ipv4,
    ipv6: () => ipv6,
    ksuid: () => ksuid,
    lowercase: () => lowercase,
    nanoid: () => nanoid,
    null: () => _null,
    number: () => number,
    rfc5322Email: () => rfc5322Email,
    string: () => string,
    time: () => time,
    ulid: () => ulid,
    undefined: () => _undefined,
    unicodeEmail: () => unicodeEmail,
    uppercase: () => uppercase,
    uuid: () => uuid,
    uuid4: () => uuid4,
    uuid6: () => uuid6,
    uuid7: () => uuid7,
    xid: () => xid
  });
  function emoji() {
    return new RegExp(_emoji, "u");
  }
  function timeSource(args) {
    const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
    const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
    return regex;
  }
  function time(args) {
    return new RegExp(`^${timeSource(args)}$`);
  }
  function datetime(args) {
    const time3 = timeSource({ precision: args.precision });
    const opts = ["Z"];
    if (args.local)
      opts.push("");
    if (args.offset)
      opts.push(`([+-]\\d{2}:\\d{2})`);
    const timeRegex = `${time3}(?:${opts.join("|")})`;
    return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
  }
  var cuid, cuid2, ulid, xid, ksuid, nanoid, duration, extendedDuration, guid, uuid, uuid4, uuid6, uuid7, email, html5Email, rfc5322Email, unicodeEmail, browserEmail, _emoji, ipv4, ipv6, cidrv4, cidrv6, base64, base64url, hostname, domain, e164, dateSource, date, string, bigint, integer, number, boolean, _null, _undefined, lowercase, uppercase;
  var init_regexes = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/regexes.js"() {
      cuid = /^[cC][^\s-]{8,}$/;
      cuid2 = /^[0-9a-z]+$/;
      ulid = /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/;
      xid = /^[0-9a-vA-V]{20}$/;
      ksuid = /^[A-Za-z0-9]{27}$/;
      nanoid = /^[a-zA-Z0-9_-]{21}$/;
      duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
      extendedDuration = /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/;
      guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
      uuid = (version2) => {
        if (!version2)
          return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000)$/;
        return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version2}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
      };
      uuid4 = /* @__PURE__ */ uuid(4);
      uuid6 = /* @__PURE__ */ uuid(6);
      uuid7 = /* @__PURE__ */ uuid(7);
      email = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
      html5Email = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
      rfc5322Email = /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
      unicodeEmail = /^[^\s@"]{1,64}@[^\s@]{1,255}$/u;
      browserEmail = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
      _emoji = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
      ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
      ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})$/;
      cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
      cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
      base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
      base64url = /^[A-Za-z0-9_-]*$/;
      hostname = /^([a-zA-Z0-9-]+\.)*[a-zA-Z0-9-]+$/;
      domain = /^([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
      e164 = /^\+(?:[0-9]){6,14}[0-9]$/;
      dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
      date = /* @__PURE__ */ new RegExp(`^${dateSource}$`);
      string = (params) => {
        const regex = params ? `[\\s\\S]{${params?.minimum ?? 0},${params?.maximum ?? ""}}` : `[\\s\\S]*`;
        return new RegExp(`^${regex}$`);
      };
      bigint = /^\d+n?$/;
      integer = /^\d+$/;
      number = /^-?\d+(?:\.\d+)?/i;
      boolean = /true|false/i;
      _null = /null/i;
      _undefined = /undefined/i;
      lowercase = /^[^A-Z]*$/;
      uppercase = /^[^a-z]*$/;
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/checks.js
  function handleCheckPropertyResult(result2, payload, property) {
    if (result2.issues.length) {
      payload.issues.push(...prefixIssues(property, result2.issues));
    }
  }
  var $ZodCheck, numericOriginMap, $ZodCheckLessThan, $ZodCheckGreaterThan, $ZodCheckMultipleOf, $ZodCheckNumberFormat, $ZodCheckBigIntFormat, $ZodCheckMaxSize, $ZodCheckMinSize, $ZodCheckSizeEquals, $ZodCheckMaxLength, $ZodCheckMinLength, $ZodCheckLengthEquals, $ZodCheckStringFormat, $ZodCheckRegex, $ZodCheckLowerCase, $ZodCheckUpperCase, $ZodCheckIncludes, $ZodCheckStartsWith, $ZodCheckEndsWith, $ZodCheckProperty, $ZodCheckMimeType, $ZodCheckOverwrite;
  var init_checks = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/checks.js"() {
      init_core();
      init_regexes();
      init_util();
      $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
        var _a;
        inst._zod ?? (inst._zod = {});
        inst._zod.def = def;
        (_a = inst._zod).onattach ?? (_a.onattach = []);
      });
      numericOriginMap = {
        number: "number",
        bigint: "bigint",
        object: "date"
      };
      $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
        $ZodCheck.init(inst, def);
        const origin = numericOriginMap[typeof def.value];
        inst._zod.onattach.push((inst2) => {
          const bag = inst2._zod.bag;
          const curr = (def.inclusive ? bag.maximum : bag.exclusiveMaximum) ?? Number.POSITIVE_INFINITY;
          if (def.value < curr) {
            if (def.inclusive)
              bag.maximum = def.value;
            else
              bag.exclusiveMaximum = def.value;
          }
        });
        inst._zod.check = (payload) => {
          if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
            return;
          }
          payload.issues.push({
            origin,
            code: "too_big",
            maximum: def.value,
            input: payload.value,
            inclusive: def.inclusive,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
        $ZodCheck.init(inst, def);
        const origin = numericOriginMap[typeof def.value];
        inst._zod.onattach.push((inst2) => {
          const bag = inst2._zod.bag;
          const curr = (def.inclusive ? bag.minimum : bag.exclusiveMinimum) ?? Number.NEGATIVE_INFINITY;
          if (def.value > curr) {
            if (def.inclusive)
              bag.minimum = def.value;
            else
              bag.exclusiveMinimum = def.value;
          }
        });
        inst._zod.check = (payload) => {
          if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
            return;
          }
          payload.issues.push({
            origin,
            code: "too_small",
            minimum: def.value,
            input: payload.value,
            inclusive: def.inclusive,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
        $ZodCheck.init(inst, def);
        inst._zod.onattach.push((inst2) => {
          var _a;
          (_a = inst2._zod.bag).multipleOf ?? (_a.multipleOf = def.value);
        });
        inst._zod.check = (payload) => {
          if (typeof payload.value !== typeof def.value)
            throw new Error("Cannot mix number and bigint in multiple_of check.");
          const isMultiple = typeof payload.value === "bigint" ? payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0;
          if (isMultiple)
            return;
          payload.issues.push({
            origin: typeof payload.value,
            code: "not_multiple_of",
            divisor: def.value,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
        $ZodCheck.init(inst, def);
        def.format = def.format || "float64";
        const isInt = def.format?.includes("int");
        const origin = isInt ? "int" : "number";
        const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
        inst._zod.onattach.push((inst2) => {
          const bag = inst2._zod.bag;
          bag.format = def.format;
          bag.minimum = minimum;
          bag.maximum = maximum;
          if (isInt)
            bag.pattern = integer;
        });
        inst._zod.check = (payload) => {
          const input = payload.value;
          if (isInt) {
            if (!Number.isInteger(input)) {
              payload.issues.push({
                expected: origin,
                format: def.format,
                code: "invalid_type",
                input,
                inst
              });
              return;
            }
            if (!Number.isSafeInteger(input)) {
              if (input > 0) {
                payload.issues.push({
                  input,
                  code: "too_big",
                  maximum: Number.MAX_SAFE_INTEGER,
                  note: "Integers must be within the safe integer range.",
                  inst,
                  origin,
                  continue: !def.abort
                });
              } else {
                payload.issues.push({
                  input,
                  code: "too_small",
                  minimum: Number.MIN_SAFE_INTEGER,
                  note: "Integers must be within the safe integer range.",
                  inst,
                  origin,
                  continue: !def.abort
                });
              }
              return;
            }
          }
          if (input < minimum) {
            payload.issues.push({
              origin: "number",
              input,
              code: "too_small",
              minimum,
              inclusive: true,
              inst,
              continue: !def.abort
            });
          }
          if (input > maximum) {
            payload.issues.push({
              origin: "number",
              input,
              code: "too_big",
              maximum,
              inst
            });
          }
        };
      });
      $ZodCheckBigIntFormat = /* @__PURE__ */ $constructor("$ZodCheckBigIntFormat", (inst, def) => {
        $ZodCheck.init(inst, def);
        const [minimum, maximum] = BIGINT_FORMAT_RANGES[def.format];
        inst._zod.onattach.push((inst2) => {
          const bag = inst2._zod.bag;
          bag.format = def.format;
          bag.minimum = minimum;
          bag.maximum = maximum;
        });
        inst._zod.check = (payload) => {
          const input = payload.value;
          if (input < minimum) {
            payload.issues.push({
              origin: "bigint",
              input,
              code: "too_small",
              minimum,
              inclusive: true,
              inst,
              continue: !def.abort
            });
          }
          if (input > maximum) {
            payload.issues.push({
              origin: "bigint",
              input,
              code: "too_big",
              maximum,
              inst
            });
          }
        };
      });
      $ZodCheckMaxSize = /* @__PURE__ */ $constructor("$ZodCheckMaxSize", (inst, def) => {
        var _a;
        $ZodCheck.init(inst, def);
        (_a = inst._zod.def).when ?? (_a.when = (payload) => {
          const val = payload.value;
          return !nullish(val) && val.size !== void 0;
        });
        inst._zod.onattach.push((inst2) => {
          const curr = inst2._zod.bag.maximum ?? Number.POSITIVE_INFINITY;
          if (def.maximum < curr)
            inst2._zod.bag.maximum = def.maximum;
        });
        inst._zod.check = (payload) => {
          const input = payload.value;
          const size = input.size;
          if (size <= def.maximum)
            return;
          payload.issues.push({
            origin: getSizableOrigin(input),
            code: "too_big",
            maximum: def.maximum,
            input,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCheckMinSize = /* @__PURE__ */ $constructor("$ZodCheckMinSize", (inst, def) => {
        var _a;
        $ZodCheck.init(inst, def);
        (_a = inst._zod.def).when ?? (_a.when = (payload) => {
          const val = payload.value;
          return !nullish(val) && val.size !== void 0;
        });
        inst._zod.onattach.push((inst2) => {
          const curr = inst2._zod.bag.minimum ?? Number.NEGATIVE_INFINITY;
          if (def.minimum > curr)
            inst2._zod.bag.minimum = def.minimum;
        });
        inst._zod.check = (payload) => {
          const input = payload.value;
          const size = input.size;
          if (size >= def.minimum)
            return;
          payload.issues.push({
            origin: getSizableOrigin(input),
            code: "too_small",
            minimum: def.minimum,
            input,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCheckSizeEquals = /* @__PURE__ */ $constructor("$ZodCheckSizeEquals", (inst, def) => {
        var _a;
        $ZodCheck.init(inst, def);
        (_a = inst._zod.def).when ?? (_a.when = (payload) => {
          const val = payload.value;
          return !nullish(val) && val.size !== void 0;
        });
        inst._zod.onattach.push((inst2) => {
          const bag = inst2._zod.bag;
          bag.minimum = def.size;
          bag.maximum = def.size;
          bag.size = def.size;
        });
        inst._zod.check = (payload) => {
          const input = payload.value;
          const size = input.size;
          if (size === def.size)
            return;
          const tooBig = size > def.size;
          payload.issues.push({
            origin: getSizableOrigin(input),
            ...tooBig ? { code: "too_big", maximum: def.size } : { code: "too_small", minimum: def.size },
            inclusive: true,
            exact: true,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
        var _a;
        $ZodCheck.init(inst, def);
        (_a = inst._zod.def).when ?? (_a.when = (payload) => {
          const val = payload.value;
          return !nullish(val) && val.length !== void 0;
        });
        inst._zod.onattach.push((inst2) => {
          const curr = inst2._zod.bag.maximum ?? Number.POSITIVE_INFINITY;
          if (def.maximum < curr)
            inst2._zod.bag.maximum = def.maximum;
        });
        inst._zod.check = (payload) => {
          const input = payload.value;
          const length = input.length;
          if (length <= def.maximum)
            return;
          const origin = getLengthableOrigin(input);
          payload.issues.push({
            origin,
            code: "too_big",
            maximum: def.maximum,
            inclusive: true,
            input,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
        var _a;
        $ZodCheck.init(inst, def);
        (_a = inst._zod.def).when ?? (_a.when = (payload) => {
          const val = payload.value;
          return !nullish(val) && val.length !== void 0;
        });
        inst._zod.onattach.push((inst2) => {
          const curr = inst2._zod.bag.minimum ?? Number.NEGATIVE_INFINITY;
          if (def.minimum > curr)
            inst2._zod.bag.minimum = def.minimum;
        });
        inst._zod.check = (payload) => {
          const input = payload.value;
          const length = input.length;
          if (length >= def.minimum)
            return;
          const origin = getLengthableOrigin(input);
          payload.issues.push({
            origin,
            code: "too_small",
            minimum: def.minimum,
            inclusive: true,
            input,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
        var _a;
        $ZodCheck.init(inst, def);
        (_a = inst._zod.def).when ?? (_a.when = (payload) => {
          const val = payload.value;
          return !nullish(val) && val.length !== void 0;
        });
        inst._zod.onattach.push((inst2) => {
          const bag = inst2._zod.bag;
          bag.minimum = def.length;
          bag.maximum = def.length;
          bag.length = def.length;
        });
        inst._zod.check = (payload) => {
          const input = payload.value;
          const length = input.length;
          if (length === def.length)
            return;
          const origin = getLengthableOrigin(input);
          const tooBig = length > def.length;
          payload.issues.push({
            origin,
            ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
            inclusive: true,
            exact: true,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
        var _a, _b;
        $ZodCheck.init(inst, def);
        inst._zod.onattach.push((inst2) => {
          const bag = inst2._zod.bag;
          bag.format = def.format;
          if (def.pattern) {
            bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
            bag.patterns.add(def.pattern);
          }
        });
        if (def.pattern)
          (_a = inst._zod).check ?? (_a.check = (payload) => {
            def.pattern.lastIndex = 0;
            if (def.pattern.test(payload.value))
              return;
            payload.issues.push({
              origin: "string",
              code: "invalid_format",
              format: def.format,
              input: payload.value,
              ...def.pattern ? { pattern: def.pattern.toString() } : {},
              inst,
              continue: !def.abort
            });
          });
        else
          (_b = inst._zod).check ?? (_b.check = () => {
          });
      });
      $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
        $ZodCheckStringFormat.init(inst, def);
        inst._zod.check = (payload) => {
          def.pattern.lastIndex = 0;
          if (def.pattern.test(payload.value))
            return;
          payload.issues.push({
            origin: "string",
            code: "invalid_format",
            format: "regex",
            input: payload.value,
            pattern: def.pattern.toString(),
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
        def.pattern ?? (def.pattern = lowercase);
        $ZodCheckStringFormat.init(inst, def);
      });
      $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
        def.pattern ?? (def.pattern = uppercase);
        $ZodCheckStringFormat.init(inst, def);
      });
      $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
        $ZodCheck.init(inst, def);
        const escapedRegex = escapeRegex(def.includes);
        const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position}}${escapedRegex}` : escapedRegex);
        def.pattern = pattern;
        inst._zod.onattach.push((inst2) => {
          const bag = inst2._zod.bag;
          bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
          bag.patterns.add(pattern);
        });
        inst._zod.check = (payload) => {
          if (payload.value.includes(def.includes, def.position))
            return;
          payload.issues.push({
            origin: "string",
            code: "invalid_format",
            format: "includes",
            includes: def.includes,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
        $ZodCheck.init(inst, def);
        const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
        def.pattern ?? (def.pattern = pattern);
        inst._zod.onattach.push((inst2) => {
          const bag = inst2._zod.bag;
          bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
          bag.patterns.add(pattern);
        });
        inst._zod.check = (payload) => {
          if (payload.value.startsWith(def.prefix))
            return;
          payload.issues.push({
            origin: "string",
            code: "invalid_format",
            format: "starts_with",
            prefix: def.prefix,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
        $ZodCheck.init(inst, def);
        const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
        def.pattern ?? (def.pattern = pattern);
        inst._zod.onattach.push((inst2) => {
          const bag = inst2._zod.bag;
          bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
          bag.patterns.add(pattern);
        });
        inst._zod.check = (payload) => {
          if (payload.value.endsWith(def.suffix))
            return;
          payload.issues.push({
            origin: "string",
            code: "invalid_format",
            format: "ends_with",
            suffix: def.suffix,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCheckProperty = /* @__PURE__ */ $constructor("$ZodCheckProperty", (inst, def) => {
        $ZodCheck.init(inst, def);
        inst._zod.check = (payload) => {
          const result2 = def.schema._zod.run({
            value: payload.value[def.property],
            issues: []
          }, {});
          if (result2 instanceof Promise) {
            return result2.then((result3) => handleCheckPropertyResult(result3, payload, def.property));
          }
          handleCheckPropertyResult(result2, payload, def.property);
          return;
        };
      });
      $ZodCheckMimeType = /* @__PURE__ */ $constructor("$ZodCheckMimeType", (inst, def) => {
        $ZodCheck.init(inst, def);
        const mimeSet = new Set(def.mime);
        inst._zod.onattach.push((inst2) => {
          inst2._zod.bag.mime = def.mime;
        });
        inst._zod.check = (payload) => {
          if (mimeSet.has(payload.value.type))
            return;
          payload.issues.push({
            code: "invalid_value",
            values: def.mime,
            input: payload.value.type,
            inst
          });
        };
      });
      $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
        $ZodCheck.init(inst, def);
        inst._zod.check = (payload) => {
          payload.value = def.tx(payload.value);
        };
      });
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/doc.js
  var Doc;
  var init_doc = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/doc.js"() {
      Doc = class {
        constructor(args = []) {
          this.content = [];
          this.indent = 0;
          if (this)
            this.args = args;
        }
        indented(fn) {
          this.indent += 1;
          fn(this);
          this.indent -= 1;
        }
        write(arg) {
          if (typeof arg === "function") {
            arg(this, { execution: "sync" });
            arg(this, { execution: "async" });
            return;
          }
          const content = arg;
          const lines = content.split("\n").filter((x) => x);
          const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
          const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
          for (const line of dedented) {
            this.content.push(line);
          }
        }
        compile() {
          const F = Function;
          const args = this?.args;
          const content = this?.content ?? [``];
          const lines = [...content.map((x) => `  ${x}`)];
          return new F(...args, lines.join("\n"));
        }
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/versions.js
  var version;
  var init_versions = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/versions.js"() {
      version = {
        major: 4,
        minor: 0,
        patch: 0
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/schemas.js
  function isValidBase64(data) {
    if (data === "")
      return true;
    if (data.length % 4 !== 0)
      return false;
    try {
      atob(data);
      return true;
    } catch {
      return false;
    }
  }
  function isValidBase64URL(data) {
    if (!base64url.test(data))
      return false;
    const base643 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
    const padded = base643.padEnd(Math.ceil(base643.length / 4) * 4, "=");
    return isValidBase64(padded);
  }
  function isValidJWT(token, algorithm = null) {
    try {
      const tokensParts = token.split(".");
      if (tokensParts.length !== 3)
        return false;
      const [header] = tokensParts;
      if (!header)
        return false;
      const parsedHeader = JSON.parse(atob(header));
      if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
        return false;
      if (!parsedHeader.alg)
        return false;
      if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
        return false;
      return true;
    } catch {
      return false;
    }
  }
  function handleArrayResult(result2, final, index) {
    if (result2.issues.length) {
      final.issues.push(...prefixIssues(index, result2.issues));
    }
    final.value[index] = result2.value;
  }
  function handleObjectResult(result2, final, key) {
    if (result2.issues.length) {
      final.issues.push(...prefixIssues(key, result2.issues));
    }
    final.value[key] = result2.value;
  }
  function handleOptionalObjectResult(result2, final, key, input) {
    if (result2.issues.length) {
      if (input[key] === void 0) {
        if (key in input) {
          final.value[key] = void 0;
        } else {
          final.value[key] = result2.value;
        }
      } else {
        final.issues.push(...prefixIssues(key, result2.issues));
      }
    } else if (result2.value === void 0) {
      if (key in input)
        final.value[key] = void 0;
    } else {
      final.value[key] = result2.value;
    }
  }
  function handleUnionResults(results, final, inst, ctx) {
    for (const result2 of results) {
      if (result2.issues.length === 0) {
        final.value = result2.value;
        return final;
      }
    }
    final.issues.push({
      code: "invalid_union",
      input: final.value,
      inst,
      errors: results.map((result2) => result2.issues.map((iss) => finalizeIssue(iss, ctx, config())))
    });
    return final;
  }
  function mergeValues(a, b) {
    if (a === b) {
      return { valid: true, data: a };
    }
    if (a instanceof Date && b instanceof Date && +a === +b) {
      return { valid: true, data: a };
    }
    if (isPlainObject(a) && isPlainObject(b)) {
      const bKeys = Object.keys(b);
      const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
      const newObj = { ...a, ...b };
      for (const key of sharedKeys) {
        const sharedValue = mergeValues(a[key], b[key]);
        if (!sharedValue.valid) {
          return {
            valid: false,
            mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
          };
        }
        newObj[key] = sharedValue.data;
      }
      return { valid: true, data: newObj };
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) {
        return { valid: false, mergeErrorPath: [] };
      }
      const newArray = [];
      for (let index = 0; index < a.length; index++) {
        const itemA = a[index];
        const itemB = b[index];
        const sharedValue = mergeValues(itemA, itemB);
        if (!sharedValue.valid) {
          return {
            valid: false,
            mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
          };
        }
        newArray.push(sharedValue.data);
      }
      return { valid: true, data: newArray };
    }
    return { valid: false, mergeErrorPath: [] };
  }
  function handleIntersectionResults(result2, left, right) {
    if (left.issues.length) {
      result2.issues.push(...left.issues);
    }
    if (right.issues.length) {
      result2.issues.push(...right.issues);
    }
    if (aborted(result2))
      return result2;
    const merged = mergeValues(left.value, right.value);
    if (!merged.valid) {
      throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(merged.mergeErrorPath)}`);
    }
    result2.value = merged.data;
    return result2;
  }
  function handleTupleResult(result2, final, index) {
    if (result2.issues.length) {
      final.issues.push(...prefixIssues(index, result2.issues));
    }
    final.value[index] = result2.value;
  }
  function handleMapResult(keyResult, valueResult, final, key, input, inst, ctx) {
    if (keyResult.issues.length) {
      if (propertyKeyTypes.has(typeof key)) {
        final.issues.push(...prefixIssues(key, keyResult.issues));
      } else {
        final.issues.push({
          origin: "map",
          code: "invalid_key",
          input,
          inst,
          issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config()))
        });
      }
    }
    if (valueResult.issues.length) {
      if (propertyKeyTypes.has(typeof key)) {
        final.issues.push(...prefixIssues(key, valueResult.issues));
      } else {
        final.issues.push({
          origin: "map",
          code: "invalid_element",
          input,
          inst,
          key,
          issues: valueResult.issues.map((iss) => finalizeIssue(iss, ctx, config()))
        });
      }
    }
    final.value.set(keyResult.value, valueResult.value);
  }
  function handleSetResult(result2, final) {
    if (result2.issues.length) {
      final.issues.push(...result2.issues);
    }
    final.value.add(result2.value);
  }
  function handleDefaultResult(payload, def) {
    if (payload.value === void 0) {
      payload.value = def.defaultValue;
    }
    return payload;
  }
  function handleNonOptionalResult(payload, inst) {
    if (!payload.issues.length && payload.value === void 0) {
      payload.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: payload.value,
        inst
      });
    }
    return payload;
  }
  function handlePipeResult(left, def, ctx) {
    if (aborted(left)) {
      return left;
    }
    return def.out._zod.run({ value: left.value, issues: left.issues }, ctx);
  }
  function handleReadonlyResult(payload) {
    payload.value = Object.freeze(payload.value);
    return payload;
  }
  function handleRefineResult(result2, payload, input, inst) {
    if (!result2) {
      const _iss = {
        code: "custom",
        input,
        inst,
        // incorporates params.error into issue reporting
        path: [...inst._zod.def.path ?? []],
        // incorporates params.error into issue reporting
        continue: !inst._zod.def.abort
        // params: inst._zod.def.params,
      };
      if (inst._zod.def.params)
        _iss.params = inst._zod.def.params;
      payload.issues.push(issue(_iss));
    }
  }
  var $ZodType, $ZodString, $ZodStringFormat, $ZodGUID, $ZodUUID, $ZodEmail, $ZodURL, $ZodEmoji, $ZodNanoID, $ZodCUID, $ZodCUID2, $ZodULID, $ZodXID, $ZodKSUID, $ZodISODateTime, $ZodISODate, $ZodISOTime, $ZodISODuration, $ZodIPv4, $ZodIPv6, $ZodCIDRv4, $ZodCIDRv6, $ZodBase64, $ZodBase64URL, $ZodE164, $ZodJWT, $ZodCustomStringFormat, $ZodNumber, $ZodNumberFormat, $ZodBoolean, $ZodBigInt, $ZodBigIntFormat, $ZodSymbol, $ZodUndefined, $ZodNull, $ZodAny, $ZodUnknown, $ZodNever, $ZodVoid, $ZodDate, $ZodArray, $ZodObject, $ZodUnion, $ZodDiscriminatedUnion, $ZodIntersection, $ZodTuple, $ZodRecord, $ZodMap, $ZodSet, $ZodEnum, $ZodLiteral, $ZodFile, $ZodTransform, $ZodOptional, $ZodNullable, $ZodDefault, $ZodPrefault, $ZodNonOptional, $ZodSuccess, $ZodCatch, $ZodNaN, $ZodPipe, $ZodReadonly, $ZodTemplateLiteral, $ZodPromise, $ZodLazy, $ZodCustom;
  var init_schemas = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/schemas.js"() {
      init_checks();
      init_core();
      init_doc();
      init_parse();
      init_regexes();
      init_util();
      init_versions();
      init_util();
      $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
        var _a;
        inst ?? (inst = {});
        inst._zod.def = def;
        inst._zod.bag = inst._zod.bag || {};
        inst._zod.version = version;
        const checks = [...inst._zod.def.checks ?? []];
        if (inst._zod.traits.has("$ZodCheck")) {
          checks.unshift(inst);
        }
        for (const ch of checks) {
          for (const fn of ch._zod.onattach) {
            fn(inst);
          }
        }
        if (checks.length === 0) {
          (_a = inst._zod).deferred ?? (_a.deferred = []);
          inst._zod.deferred?.push(() => {
            inst._zod.run = inst._zod.parse;
          });
        } else {
          const runChecks = (payload, checks2, ctx) => {
            let isAborted = aborted(payload);
            let asyncResult;
            for (const ch of checks2) {
              if (ch._zod.def.when) {
                const shouldRun = ch._zod.def.when(payload);
                if (!shouldRun)
                  continue;
              } else if (isAborted) {
                continue;
              }
              const currLen = payload.issues.length;
              const _ = ch._zod.check(payload);
              if (_ instanceof Promise && ctx?.async === false) {
                throw new $ZodAsyncError();
              }
              if (asyncResult || _ instanceof Promise) {
                asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
                  await _;
                  const nextLen = payload.issues.length;
                  if (nextLen === currLen)
                    return;
                  if (!isAborted)
                    isAborted = aborted(payload, currLen);
                });
              } else {
                const nextLen = payload.issues.length;
                if (nextLen === currLen)
                  continue;
                if (!isAborted)
                  isAborted = aborted(payload, currLen);
              }
            }
            if (asyncResult) {
              return asyncResult.then(() => {
                return payload;
              });
            }
            return payload;
          };
          inst._zod.run = (payload, ctx) => {
            const result2 = inst._zod.parse(payload, ctx);
            if (result2 instanceof Promise) {
              if (ctx.async === false)
                throw new $ZodAsyncError();
              return result2.then((result3) => runChecks(result3, checks, ctx));
            }
            return runChecks(result2, checks, ctx);
          };
        }
        inst["~standard"] = {
          validate: (value) => {
            try {
              const r = safeParse(inst, value);
              return r.success ? { value: r.data } : { issues: r.error?.issues };
            } catch (_) {
              return safeParseAsync(inst, value).then((r) => r.success ? { value: r.data } : { issues: r.error?.issues });
            }
          },
          vendor: "zod",
          version: 1
        };
      });
      $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.pattern = [...inst?._zod.bag?.patterns ?? []].pop() ?? string(inst._zod.bag);
        inst._zod.parse = (payload, _) => {
          if (def.coerce)
            try {
              payload.value = String(payload.value);
            } catch (_2) {
            }
          if (typeof payload.value === "string")
            return payload;
          payload.issues.push({
            expected: "string",
            code: "invalid_type",
            input: payload.value,
            inst
          });
          return payload;
        };
      });
      $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
        $ZodCheckStringFormat.init(inst, def);
        $ZodString.init(inst, def);
      });
      $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
        def.pattern ?? (def.pattern = guid);
        $ZodStringFormat.init(inst, def);
      });
      $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
        if (def.version) {
          const versionMap = {
            v1: 1,
            v2: 2,
            v3: 3,
            v4: 4,
            v5: 5,
            v6: 6,
            v7: 7,
            v8: 8
          };
          const v = versionMap[def.version];
          if (v === void 0)
            throw new Error(`Invalid UUID version: "${def.version}"`);
          def.pattern ?? (def.pattern = uuid(v));
        } else
          def.pattern ?? (def.pattern = uuid());
        $ZodStringFormat.init(inst, def);
      });
      $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
        def.pattern ?? (def.pattern = email);
        $ZodStringFormat.init(inst, def);
      });
      $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
        $ZodStringFormat.init(inst, def);
        inst._zod.check = (payload) => {
          try {
            const orig = payload.value;
            const url2 = new URL(orig);
            const href = url2.href;
            if (def.hostname) {
              def.hostname.lastIndex = 0;
              if (!def.hostname.test(url2.hostname)) {
                payload.issues.push({
                  code: "invalid_format",
                  format: "url",
                  note: "Invalid hostname",
                  pattern: hostname.source,
                  input: payload.value,
                  inst,
                  continue: !def.abort
                });
              }
            }
            if (def.protocol) {
              def.protocol.lastIndex = 0;
              if (!def.protocol.test(url2.protocol.endsWith(":") ? url2.protocol.slice(0, -1) : url2.protocol)) {
                payload.issues.push({
                  code: "invalid_format",
                  format: "url",
                  note: "Invalid protocol",
                  pattern: def.protocol.source,
                  input: payload.value,
                  inst,
                  continue: !def.abort
                });
              }
            }
            if (!orig.endsWith("/") && href.endsWith("/")) {
              payload.value = href.slice(0, -1);
            } else {
              payload.value = href;
            }
            return;
          } catch (_) {
            payload.issues.push({
              code: "invalid_format",
              format: "url",
              input: payload.value,
              inst,
              continue: !def.abort
            });
          }
        };
      });
      $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
        def.pattern ?? (def.pattern = emoji());
        $ZodStringFormat.init(inst, def);
      });
      $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
        def.pattern ?? (def.pattern = nanoid);
        $ZodStringFormat.init(inst, def);
      });
      $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
        def.pattern ?? (def.pattern = cuid);
        $ZodStringFormat.init(inst, def);
      });
      $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
        def.pattern ?? (def.pattern = cuid2);
        $ZodStringFormat.init(inst, def);
      });
      $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
        def.pattern ?? (def.pattern = ulid);
        $ZodStringFormat.init(inst, def);
      });
      $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
        def.pattern ?? (def.pattern = xid);
        $ZodStringFormat.init(inst, def);
      });
      $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
        def.pattern ?? (def.pattern = ksuid);
        $ZodStringFormat.init(inst, def);
      });
      $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
        def.pattern ?? (def.pattern = datetime(def));
        $ZodStringFormat.init(inst, def);
      });
      $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
        def.pattern ?? (def.pattern = date);
        $ZodStringFormat.init(inst, def);
      });
      $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
        def.pattern ?? (def.pattern = time(def));
        $ZodStringFormat.init(inst, def);
      });
      $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
        def.pattern ?? (def.pattern = duration);
        $ZodStringFormat.init(inst, def);
      });
      $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
        def.pattern ?? (def.pattern = ipv4);
        $ZodStringFormat.init(inst, def);
        inst._zod.onattach.push((inst2) => {
          const bag = inst2._zod.bag;
          bag.format = `ipv4`;
        });
      });
      $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
        def.pattern ?? (def.pattern = ipv6);
        $ZodStringFormat.init(inst, def);
        inst._zod.onattach.push((inst2) => {
          const bag = inst2._zod.bag;
          bag.format = `ipv6`;
        });
        inst._zod.check = (payload) => {
          try {
            new URL(`http://[${payload.value}]`);
          } catch {
            payload.issues.push({
              code: "invalid_format",
              format: "ipv6",
              input: payload.value,
              inst,
              continue: !def.abort
            });
          }
        };
      });
      $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
        def.pattern ?? (def.pattern = cidrv4);
        $ZodStringFormat.init(inst, def);
      });
      $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
        def.pattern ?? (def.pattern = cidrv6);
        $ZodStringFormat.init(inst, def);
        inst._zod.check = (payload) => {
          const [address, prefix] = payload.value.split("/");
          try {
            if (!prefix)
              throw new Error();
            const prefixNum = Number(prefix);
            if (`${prefixNum}` !== prefix)
              throw new Error();
            if (prefixNum < 0 || prefixNum > 128)
              throw new Error();
            new URL(`http://[${address}]`);
          } catch {
            payload.issues.push({
              code: "invalid_format",
              format: "cidrv6",
              input: payload.value,
              inst,
              continue: !def.abort
            });
          }
        };
      });
      $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
        def.pattern ?? (def.pattern = base64);
        $ZodStringFormat.init(inst, def);
        inst._zod.onattach.push((inst2) => {
          inst2._zod.bag.contentEncoding = "base64";
        });
        inst._zod.check = (payload) => {
          if (isValidBase64(payload.value))
            return;
          payload.issues.push({
            code: "invalid_format",
            format: "base64",
            input: payload.value,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
        def.pattern ?? (def.pattern = base64url);
        $ZodStringFormat.init(inst, def);
        inst._zod.onattach.push((inst2) => {
          inst2._zod.bag.contentEncoding = "base64url";
        });
        inst._zod.check = (payload) => {
          if (isValidBase64URL(payload.value))
            return;
          payload.issues.push({
            code: "invalid_format",
            format: "base64url",
            input: payload.value,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
        def.pattern ?? (def.pattern = e164);
        $ZodStringFormat.init(inst, def);
      });
      $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
        $ZodStringFormat.init(inst, def);
        inst._zod.check = (payload) => {
          if (isValidJWT(payload.value, def.alg))
            return;
          payload.issues.push({
            code: "invalid_format",
            format: "jwt",
            input: payload.value,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodCustomStringFormat = /* @__PURE__ */ $constructor("$ZodCustomStringFormat", (inst, def) => {
        $ZodStringFormat.init(inst, def);
        inst._zod.check = (payload) => {
          if (def.fn(payload.value))
            return;
          payload.issues.push({
            code: "invalid_format",
            format: def.format,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        };
      });
      $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.pattern = inst._zod.bag.pattern ?? number;
        inst._zod.parse = (payload, _ctx) => {
          if (def.coerce)
            try {
              payload.value = Number(payload.value);
            } catch (_) {
            }
          const input = payload.value;
          if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
            return payload;
          }
          const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? "Infinity" : void 0 : void 0;
          payload.issues.push({
            expected: "number",
            code: "invalid_type",
            input,
            inst,
            ...received ? { received } : {}
          });
          return payload;
        };
      });
      $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
        $ZodCheckNumberFormat.init(inst, def);
        $ZodNumber.init(inst, def);
      });
      $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.pattern = boolean;
        inst._zod.parse = (payload, _ctx) => {
          if (def.coerce)
            try {
              payload.value = Boolean(payload.value);
            } catch (_) {
            }
          const input = payload.value;
          if (typeof input === "boolean")
            return payload;
          payload.issues.push({
            expected: "boolean",
            code: "invalid_type",
            input,
            inst
          });
          return payload;
        };
      });
      $ZodBigInt = /* @__PURE__ */ $constructor("$ZodBigInt", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.pattern = bigint;
        inst._zod.parse = (payload, _ctx) => {
          if (def.coerce)
            try {
              payload.value = BigInt(payload.value);
            } catch (_) {
            }
          if (typeof payload.value === "bigint")
            return payload;
          payload.issues.push({
            expected: "bigint",
            code: "invalid_type",
            input: payload.value,
            inst
          });
          return payload;
        };
      });
      $ZodBigIntFormat = /* @__PURE__ */ $constructor("$ZodBigInt", (inst, def) => {
        $ZodCheckBigIntFormat.init(inst, def);
        $ZodBigInt.init(inst, def);
      });
      $ZodSymbol = /* @__PURE__ */ $constructor("$ZodSymbol", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, _ctx) => {
          const input = payload.value;
          if (typeof input === "symbol")
            return payload;
          payload.issues.push({
            expected: "symbol",
            code: "invalid_type",
            input,
            inst
          });
          return payload;
        };
      });
      $ZodUndefined = /* @__PURE__ */ $constructor("$ZodUndefined", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.pattern = _undefined;
        inst._zod.values = /* @__PURE__ */ new Set([void 0]);
        inst._zod.optin = "optional";
        inst._zod.optout = "optional";
        inst._zod.parse = (payload, _ctx) => {
          const input = payload.value;
          if (typeof input === "undefined")
            return payload;
          payload.issues.push({
            expected: "undefined",
            code: "invalid_type",
            input,
            inst
          });
          return payload;
        };
      });
      $ZodNull = /* @__PURE__ */ $constructor("$ZodNull", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.pattern = _null;
        inst._zod.values = /* @__PURE__ */ new Set([null]);
        inst._zod.parse = (payload, _ctx) => {
          const input = payload.value;
          if (input === null)
            return payload;
          payload.issues.push({
            expected: "null",
            code: "invalid_type",
            input,
            inst
          });
          return payload;
        };
      });
      $ZodAny = /* @__PURE__ */ $constructor("$ZodAny", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload) => payload;
      });
      $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload) => payload;
      });
      $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, _ctx) => {
          payload.issues.push({
            expected: "never",
            code: "invalid_type",
            input: payload.value,
            inst
          });
          return payload;
        };
      });
      $ZodVoid = /* @__PURE__ */ $constructor("$ZodVoid", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, _ctx) => {
          const input = payload.value;
          if (typeof input === "undefined")
            return payload;
          payload.issues.push({
            expected: "void",
            code: "invalid_type",
            input,
            inst
          });
          return payload;
        };
      });
      $ZodDate = /* @__PURE__ */ $constructor("$ZodDate", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, _ctx) => {
          if (def.coerce) {
            try {
              payload.value = new Date(payload.value);
            } catch (_err) {
            }
          }
          const input = payload.value;
          const isDate = input instanceof Date;
          const isValidDate = isDate && !Number.isNaN(input.getTime());
          if (isValidDate)
            return payload;
          payload.issues.push({
            expected: "date",
            code: "invalid_type",
            input,
            ...isDate ? { received: "Invalid Date" } : {},
            inst
          });
          return payload;
        };
      });
      $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, ctx) => {
          const input = payload.value;
          if (!Array.isArray(input)) {
            payload.issues.push({
              expected: "array",
              code: "invalid_type",
              input,
              inst
            });
            return payload;
          }
          payload.value = Array(input.length);
          const proms = [];
          for (let i = 0; i < input.length; i++) {
            const item = input[i];
            const result2 = def.element._zod.run({
              value: item,
              issues: []
            }, ctx);
            if (result2 instanceof Promise) {
              proms.push(result2.then((result3) => handleArrayResult(result3, payload, i)));
            } else {
              handleArrayResult(result2, payload, i);
            }
          }
          if (proms.length) {
            return Promise.all(proms).then(() => payload);
          }
          return payload;
        };
      });
      $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
        $ZodType.init(inst, def);
        const _normalized = cached(() => {
          const keys = Object.keys(def.shape);
          for (const k of keys) {
            if (!(def.shape[k] instanceof $ZodType)) {
              throw new Error(`Invalid element at key "${k}": expected a Zod schema`);
            }
          }
          const okeys = optionalKeys(def.shape);
          return {
            shape: def.shape,
            keys,
            keySet: new Set(keys),
            numKeys: keys.length,
            optionalKeys: new Set(okeys)
          };
        });
        defineLazy(inst._zod, "propValues", () => {
          const shape = def.shape;
          const propValues = {};
          for (const key in shape) {
            const field = shape[key]._zod;
            if (field.values) {
              propValues[key] ?? (propValues[key] = /* @__PURE__ */ new Set());
              for (const v of field.values)
                propValues[key].add(v);
            }
          }
          return propValues;
        });
        const generateFastpass = (shape) => {
          const doc = new Doc(["shape", "payload", "ctx"]);
          const normalized = _normalized.value;
          const parseStr = (key) => {
            const k = esc(key);
            return `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
          };
          doc.write(`const input = payload.value;`);
          const ids2 = /* @__PURE__ */ Object.create(null);
          let counter = 0;
          for (const key of normalized.keys) {
            ids2[key] = `key_${counter++}`;
          }
          doc.write(`const newResult = {}`);
          for (const key of normalized.keys) {
            if (normalized.optionalKeys.has(key)) {
              const id = ids2[key];
              doc.write(`const ${id} = ${parseStr(key)};`);
              const k = esc(key);
              doc.write(`
        if (${id}.issues.length) {
          if (input[${k}] === undefined) {
            if (${k} in input) {
              newResult[${k}] = undefined;
            }
          } else {
            payload.issues = payload.issues.concat(
              ${id}.issues.map((iss) => ({
                ...iss,
                path: iss.path ? [${k}, ...iss.path] : [${k}],
              }))
            );
          }
        } else if (${id}.value === undefined) {
          if (${k} in input) newResult[${k}] = undefined;
        } else {
          newResult[${k}] = ${id}.value;
        }
        `);
            } else {
              const id = ids2[key];
              doc.write(`const ${id} = ${parseStr(key)};`);
              doc.write(`
          if (${id}.issues.length) payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${esc(key)}, ...iss.path] : [${esc(key)}]
          })));`);
              doc.write(`newResult[${esc(key)}] = ${id}.value`);
            }
          }
          doc.write(`payload.value = newResult;`);
          doc.write(`return payload;`);
          const fn = doc.compile();
          return (payload, ctx) => fn(shape, payload, ctx);
        };
        let fastpass;
        const isObject2 = isObject;
        const jit = !globalConfig.jitless;
        const allowsEval2 = allowsEval;
        const fastEnabled = jit && allowsEval2.value;
        const catchall = def.catchall;
        let value;
        inst._zod.parse = (payload, ctx) => {
          value ?? (value = _normalized.value);
          const input = payload.value;
          if (!isObject2(input)) {
            payload.issues.push({
              expected: "object",
              code: "invalid_type",
              input,
              inst
            });
            return payload;
          }
          const proms = [];
          if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
            if (!fastpass)
              fastpass = generateFastpass(def.shape);
            payload = fastpass(payload, ctx);
          } else {
            payload.value = {};
            const shape = value.shape;
            for (const key of value.keys) {
              const el = shape[key];
              const r = el._zod.run({ value: input[key], issues: [] }, ctx);
              const isOptional = el._zod.optin === "optional" && el._zod.optout === "optional";
              if (r instanceof Promise) {
                proms.push(r.then((r2) => isOptional ? handleOptionalObjectResult(r2, payload, key, input) : handleObjectResult(r2, payload, key)));
              } else if (isOptional) {
                handleOptionalObjectResult(r, payload, key, input);
              } else {
                handleObjectResult(r, payload, key);
              }
            }
          }
          if (!catchall) {
            return proms.length ? Promise.all(proms).then(() => payload) : payload;
          }
          const unrecognized = [];
          const keySet = value.keySet;
          const _catchall = catchall._zod;
          const t = _catchall.def.type;
          for (const key of Object.keys(input)) {
            if (keySet.has(key))
              continue;
            if (t === "never") {
              unrecognized.push(key);
              continue;
            }
            const r = _catchall.run({ value: input[key], issues: [] }, ctx);
            if (r instanceof Promise) {
              proms.push(r.then((r2) => handleObjectResult(r2, payload, key)));
            } else {
              handleObjectResult(r, payload, key);
            }
          }
          if (unrecognized.length) {
            payload.issues.push({
              code: "unrecognized_keys",
              keys: unrecognized,
              input,
              inst
            });
          }
          if (!proms.length)
            return payload;
          return Promise.all(proms).then(() => {
            return payload;
          });
        };
      });
      $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
        $ZodType.init(inst, def);
        defineLazy(inst._zod, "optin", () => def.options.some((o) => o._zod.optin === "optional") ? "optional" : void 0);
        defineLazy(inst._zod, "optout", () => def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0);
        defineLazy(inst._zod, "values", () => {
          if (def.options.every((o) => o._zod.values)) {
            return new Set(def.options.flatMap((option) => Array.from(option._zod.values)));
          }
          return void 0;
        });
        defineLazy(inst._zod, "pattern", () => {
          if (def.options.every((o) => o._zod.pattern)) {
            const patterns = def.options.map((o) => o._zod.pattern);
            return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
          }
          return void 0;
        });
        inst._zod.parse = (payload, ctx) => {
          let async = false;
          const results = [];
          for (const option of def.options) {
            const result2 = option._zod.run({
              value: payload.value,
              issues: []
            }, ctx);
            if (result2 instanceof Promise) {
              results.push(result2);
              async = true;
            } else {
              if (result2.issues.length === 0)
                return result2;
              results.push(result2);
            }
          }
          if (!async)
            return handleUnionResults(results, payload, inst, ctx);
          return Promise.all(results).then((results2) => {
            return handleUnionResults(results2, payload, inst, ctx);
          });
        };
      });
      $ZodDiscriminatedUnion = /* @__PURE__ */ $constructor("$ZodDiscriminatedUnion", (inst, def) => {
        $ZodUnion.init(inst, def);
        const _super = inst._zod.parse;
        defineLazy(inst._zod, "propValues", () => {
          const propValues = {};
          for (const option of def.options) {
            const pv = option._zod.propValues;
            if (!pv || Object.keys(pv).length === 0)
              throw new Error(`Invalid discriminated union option at index "${def.options.indexOf(option)}"`);
            for (const [k, v] of Object.entries(pv)) {
              if (!propValues[k])
                propValues[k] = /* @__PURE__ */ new Set();
              for (const val of v) {
                propValues[k].add(val);
              }
            }
          }
          return propValues;
        });
        const disc = cached(() => {
          const opts = def.options;
          const map2 = /* @__PURE__ */ new Map();
          for (const o of opts) {
            const values = o._zod.propValues[def.discriminator];
            if (!values || values.size === 0)
              throw new Error(`Invalid discriminated union option at index "${def.options.indexOf(o)}"`);
            for (const v of values) {
              if (map2.has(v)) {
                throw new Error(`Duplicate discriminator value "${String(v)}"`);
              }
              map2.set(v, o);
            }
          }
          return map2;
        });
        inst._zod.parse = (payload, ctx) => {
          const input = payload.value;
          if (!isObject(input)) {
            payload.issues.push({
              code: "invalid_type",
              expected: "object",
              input,
              inst
            });
            return payload;
          }
          const opt = disc.value.get(input?.[def.discriminator]);
          if (opt) {
            return opt._zod.run(payload, ctx);
          }
          if (def.unionFallback) {
            return _super(payload, ctx);
          }
          payload.issues.push({
            code: "invalid_union",
            errors: [],
            note: "No matching discriminator",
            input,
            path: [def.discriminator],
            inst
          });
          return payload;
        };
      });
      $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, ctx) => {
          const input = payload.value;
          const left = def.left._zod.run({ value: input, issues: [] }, ctx);
          const right = def.right._zod.run({ value: input, issues: [] }, ctx);
          const async = left instanceof Promise || right instanceof Promise;
          if (async) {
            return Promise.all([left, right]).then(([left2, right2]) => {
              return handleIntersectionResults(payload, left2, right2);
            });
          }
          return handleIntersectionResults(payload, left, right);
        };
      });
      $ZodTuple = /* @__PURE__ */ $constructor("$ZodTuple", (inst, def) => {
        $ZodType.init(inst, def);
        const items = def.items;
        const optStart = items.length - [...items].reverse().findIndex((item) => item._zod.optin !== "optional");
        inst._zod.parse = (payload, ctx) => {
          const input = payload.value;
          if (!Array.isArray(input)) {
            payload.issues.push({
              input,
              inst,
              expected: "tuple",
              code: "invalid_type"
            });
            return payload;
          }
          payload.value = [];
          const proms = [];
          if (!def.rest) {
            const tooBig = input.length > items.length;
            const tooSmall = input.length < optStart - 1;
            if (tooBig || tooSmall) {
              payload.issues.push({
                input,
                inst,
                origin: "array",
                ...tooBig ? { code: "too_big", maximum: items.length } : { code: "too_small", minimum: items.length }
              });
              return payload;
            }
          }
          let i = -1;
          for (const item of items) {
            i++;
            if (i >= input.length) {
              if (i >= optStart)
                continue;
            }
            const result2 = item._zod.run({
              value: input[i],
              issues: []
            }, ctx);
            if (result2 instanceof Promise) {
              proms.push(result2.then((result3) => handleTupleResult(result3, payload, i)));
            } else {
              handleTupleResult(result2, payload, i);
            }
          }
          if (def.rest) {
            const rest = input.slice(items.length);
            for (const el of rest) {
              i++;
              const result2 = def.rest._zod.run({
                value: el,
                issues: []
              }, ctx);
              if (result2 instanceof Promise) {
                proms.push(result2.then((result3) => handleTupleResult(result3, payload, i)));
              } else {
                handleTupleResult(result2, payload, i);
              }
            }
          }
          if (proms.length)
            return Promise.all(proms).then(() => payload);
          return payload;
        };
      });
      $ZodRecord = /* @__PURE__ */ $constructor("$ZodRecord", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, ctx) => {
          const input = payload.value;
          if (!isPlainObject(input)) {
            payload.issues.push({
              expected: "record",
              code: "invalid_type",
              input,
              inst
            });
            return payload;
          }
          const proms = [];
          if (def.keyType._zod.values) {
            const values = def.keyType._zod.values;
            payload.value = {};
            for (const key of values) {
              if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
                const result2 = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
                if (result2 instanceof Promise) {
                  proms.push(result2.then((result3) => {
                    if (result3.issues.length) {
                      payload.issues.push(...prefixIssues(key, result3.issues));
                    }
                    payload.value[key] = result3.value;
                  }));
                } else {
                  if (result2.issues.length) {
                    payload.issues.push(...prefixIssues(key, result2.issues));
                  }
                  payload.value[key] = result2.value;
                }
              }
            }
            let unrecognized;
            for (const key in input) {
              if (!values.has(key)) {
                unrecognized = unrecognized ?? [];
                unrecognized.push(key);
              }
            }
            if (unrecognized && unrecognized.length > 0) {
              payload.issues.push({
                code: "unrecognized_keys",
                input,
                inst,
                keys: unrecognized
              });
            }
          } else {
            payload.value = {};
            for (const key of Reflect.ownKeys(input)) {
              if (key === "__proto__")
                continue;
              const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
              if (keyResult instanceof Promise) {
                throw new Error("Async schemas not supported in object keys currently");
              }
              if (keyResult.issues.length) {
                payload.issues.push({
                  origin: "record",
                  code: "invalid_key",
                  issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
                  input: key,
                  path: [key],
                  inst
                });
                payload.value[keyResult.value] = keyResult.value;
                continue;
              }
              const result2 = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
              if (result2 instanceof Promise) {
                proms.push(result2.then((result3) => {
                  if (result3.issues.length) {
                    payload.issues.push(...prefixIssues(key, result3.issues));
                  }
                  payload.value[keyResult.value] = result3.value;
                }));
              } else {
                if (result2.issues.length) {
                  payload.issues.push(...prefixIssues(key, result2.issues));
                }
                payload.value[keyResult.value] = result2.value;
              }
            }
          }
          if (proms.length) {
            return Promise.all(proms).then(() => payload);
          }
          return payload;
        };
      });
      $ZodMap = /* @__PURE__ */ $constructor("$ZodMap", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, ctx) => {
          const input = payload.value;
          if (!(input instanceof Map)) {
            payload.issues.push({
              expected: "map",
              code: "invalid_type",
              input,
              inst
            });
            return payload;
          }
          const proms = [];
          payload.value = /* @__PURE__ */ new Map();
          for (const [key, value] of input) {
            const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
            const valueResult = def.valueType._zod.run({ value, issues: [] }, ctx);
            if (keyResult instanceof Promise || valueResult instanceof Promise) {
              proms.push(Promise.all([keyResult, valueResult]).then(([keyResult2, valueResult2]) => {
                handleMapResult(keyResult2, valueResult2, payload, key, input, inst, ctx);
              }));
            } else {
              handleMapResult(keyResult, valueResult, payload, key, input, inst, ctx);
            }
          }
          if (proms.length)
            return Promise.all(proms).then(() => payload);
          return payload;
        };
      });
      $ZodSet = /* @__PURE__ */ $constructor("$ZodSet", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, ctx) => {
          const input = payload.value;
          if (!(input instanceof Set)) {
            payload.issues.push({
              input,
              inst,
              expected: "set",
              code: "invalid_type"
            });
            return payload;
          }
          const proms = [];
          payload.value = /* @__PURE__ */ new Set();
          for (const item of input) {
            const result2 = def.valueType._zod.run({ value: item, issues: [] }, ctx);
            if (result2 instanceof Promise) {
              proms.push(result2.then((result3) => handleSetResult(result3, payload)));
            } else
              handleSetResult(result2, payload);
          }
          if (proms.length)
            return Promise.all(proms).then(() => payload);
          return payload;
        };
      });
      $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
        $ZodType.init(inst, def);
        const values = getEnumValues(def.entries);
        inst._zod.values = new Set(values);
        inst._zod.pattern = new RegExp(`^(${values.filter((k) => propertyKeyTypes.has(typeof k)).map((o) => typeof o === "string" ? escapeRegex(o) : o.toString()).join("|")})$`);
        inst._zod.parse = (payload, _ctx) => {
          const input = payload.value;
          if (inst._zod.values.has(input)) {
            return payload;
          }
          payload.issues.push({
            code: "invalid_value",
            values,
            input,
            inst
          });
          return payload;
        };
      });
      $ZodLiteral = /* @__PURE__ */ $constructor("$ZodLiteral", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.values = new Set(def.values);
        inst._zod.pattern = new RegExp(`^(${def.values.map((o) => typeof o === "string" ? escapeRegex(o) : o ? o.toString() : String(o)).join("|")})$`);
        inst._zod.parse = (payload, _ctx) => {
          const input = payload.value;
          if (inst._zod.values.has(input)) {
            return payload;
          }
          payload.issues.push({
            code: "invalid_value",
            values: def.values,
            input,
            inst
          });
          return payload;
        };
      });
      $ZodFile = /* @__PURE__ */ $constructor("$ZodFile", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, _ctx) => {
          const input = payload.value;
          if (input instanceof File)
            return payload;
          payload.issues.push({
            expected: "file",
            code: "invalid_type",
            input,
            inst
          });
          return payload;
        };
      });
      $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, _ctx) => {
          const _out = def.transform(payload.value, payload);
          if (_ctx.async) {
            const output = _out instanceof Promise ? _out : Promise.resolve(_out);
            return output.then((output2) => {
              payload.value = output2;
              return payload;
            });
          }
          if (_out instanceof Promise) {
            throw new $ZodAsyncError();
          }
          payload.value = _out;
          return payload;
        };
      });
      $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.optin = "optional";
        inst._zod.optout = "optional";
        defineLazy(inst._zod, "values", () => {
          return def.innerType._zod.values ? /* @__PURE__ */ new Set([...def.innerType._zod.values, void 0]) : void 0;
        });
        defineLazy(inst._zod, "pattern", () => {
          const pattern = def.innerType._zod.pattern;
          return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : void 0;
        });
        inst._zod.parse = (payload, ctx) => {
          if (def.innerType._zod.optin === "optional") {
            return def.innerType._zod.run(payload, ctx);
          }
          if (payload.value === void 0) {
            return payload;
          }
          return def.innerType._zod.run(payload, ctx);
        };
      });
      $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
        $ZodType.init(inst, def);
        defineLazy(inst._zod, "optin", () => def.innerType._zod.optin);
        defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
        defineLazy(inst._zod, "pattern", () => {
          const pattern = def.innerType._zod.pattern;
          return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : void 0;
        });
        defineLazy(inst._zod, "values", () => {
          return def.innerType._zod.values ? /* @__PURE__ */ new Set([...def.innerType._zod.values, null]) : void 0;
        });
        inst._zod.parse = (payload, ctx) => {
          if (payload.value === null)
            return payload;
          return def.innerType._zod.run(payload, ctx);
        };
      });
      $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.optin = "optional";
        defineLazy(inst._zod, "values", () => def.innerType._zod.values);
        inst._zod.parse = (payload, ctx) => {
          if (payload.value === void 0) {
            payload.value = def.defaultValue;
            return payload;
          }
          const result2 = def.innerType._zod.run(payload, ctx);
          if (result2 instanceof Promise) {
            return result2.then((result3) => handleDefaultResult(result3, def));
          }
          return handleDefaultResult(result2, def);
        };
      });
      $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.optin = "optional";
        defineLazy(inst._zod, "values", () => def.innerType._zod.values);
        inst._zod.parse = (payload, ctx) => {
          if (payload.value === void 0) {
            payload.value = def.defaultValue;
          }
          return def.innerType._zod.run(payload, ctx);
        };
      });
      $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
        $ZodType.init(inst, def);
        defineLazy(inst._zod, "values", () => {
          const v = def.innerType._zod.values;
          return v ? new Set([...v].filter((x) => x !== void 0)) : void 0;
        });
        inst._zod.parse = (payload, ctx) => {
          const result2 = def.innerType._zod.run(payload, ctx);
          if (result2 instanceof Promise) {
            return result2.then((result3) => handleNonOptionalResult(result3, inst));
          }
          return handleNonOptionalResult(result2, inst);
        };
      });
      $ZodSuccess = /* @__PURE__ */ $constructor("$ZodSuccess", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, ctx) => {
          const result2 = def.innerType._zod.run(payload, ctx);
          if (result2 instanceof Promise) {
            return result2.then((result3) => {
              payload.value = result3.issues.length === 0;
              return payload;
            });
          }
          payload.value = result2.issues.length === 0;
          return payload;
        };
      });
      $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.optin = "optional";
        defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
        defineLazy(inst._zod, "values", () => def.innerType._zod.values);
        inst._zod.parse = (payload, ctx) => {
          const result2 = def.innerType._zod.run(payload, ctx);
          if (result2 instanceof Promise) {
            return result2.then((result3) => {
              payload.value = result3.value;
              if (result3.issues.length) {
                payload.value = def.catchValue({
                  ...payload,
                  error: {
                    issues: result3.issues.map((iss) => finalizeIssue(iss, ctx, config()))
                  },
                  input: payload.value
                });
                payload.issues = [];
              }
              return payload;
            });
          }
          payload.value = result2.value;
          if (result2.issues.length) {
            payload.value = def.catchValue({
              ...payload,
              error: {
                issues: result2.issues.map((iss) => finalizeIssue(iss, ctx, config()))
              },
              input: payload.value
            });
            payload.issues = [];
          }
          return payload;
        };
      });
      $ZodNaN = /* @__PURE__ */ $constructor("$ZodNaN", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, _ctx) => {
          if (typeof payload.value !== "number" || !Number.isNaN(payload.value)) {
            payload.issues.push({
              input: payload.value,
              inst,
              expected: "nan",
              code: "invalid_type"
            });
            return payload;
          }
          return payload;
        };
      });
      $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
        $ZodType.init(inst, def);
        defineLazy(inst._zod, "values", () => def.in._zod.values);
        defineLazy(inst._zod, "optin", () => def.in._zod.optin);
        defineLazy(inst._zod, "optout", () => def.out._zod.optout);
        inst._zod.parse = (payload, ctx) => {
          const left = def.in._zod.run(payload, ctx);
          if (left instanceof Promise) {
            return left.then((left2) => handlePipeResult(left2, def, ctx));
          }
          return handlePipeResult(left, def, ctx);
        };
      });
      $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
        $ZodType.init(inst, def);
        defineLazy(inst._zod, "propValues", () => def.innerType._zod.propValues);
        defineLazy(inst._zod, "values", () => def.innerType._zod.values);
        defineLazy(inst._zod, "optin", () => def.innerType._zod.optin);
        defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
        inst._zod.parse = (payload, ctx) => {
          const result2 = def.innerType._zod.run(payload, ctx);
          if (result2 instanceof Promise) {
            return result2.then(handleReadonlyResult);
          }
          return handleReadonlyResult(result2);
        };
      });
      $ZodTemplateLiteral = /* @__PURE__ */ $constructor("$ZodTemplateLiteral", (inst, def) => {
        $ZodType.init(inst, def);
        const regexParts = [];
        for (const part of def.parts) {
          if (part instanceof $ZodType) {
            if (!part._zod.pattern) {
              throw new Error(`Invalid template literal part, no pattern found: ${[...part._zod.traits].shift()}`);
            }
            const source = part._zod.pattern instanceof RegExp ? part._zod.pattern.source : part._zod.pattern;
            if (!source)
              throw new Error(`Invalid template literal part: ${part._zod.traits}`);
            const start = source.startsWith("^") ? 1 : 0;
            const end = source.endsWith("$") ? source.length - 1 : source.length;
            regexParts.push(source.slice(start, end));
          } else if (part === null || primitiveTypes.has(typeof part)) {
            regexParts.push(escapeRegex(`${part}`));
          } else {
            throw new Error(`Invalid template literal part: ${part}`);
          }
        }
        inst._zod.pattern = new RegExp(`^${regexParts.join("")}$`);
        inst._zod.parse = (payload, _ctx) => {
          if (typeof payload.value !== "string") {
            payload.issues.push({
              input: payload.value,
              inst,
              expected: "template_literal",
              code: "invalid_type"
            });
            return payload;
          }
          inst._zod.pattern.lastIndex = 0;
          if (!inst._zod.pattern.test(payload.value)) {
            payload.issues.push({
              input: payload.value,
              inst,
              code: "invalid_format",
              format: "template_literal",
              pattern: inst._zod.pattern.source
            });
            return payload;
          }
          return payload;
        };
      });
      $ZodPromise = /* @__PURE__ */ $constructor("$ZodPromise", (inst, def) => {
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, ctx) => {
          return Promise.resolve(payload.value).then((inner) => def.innerType._zod.run({ value: inner, issues: [] }, ctx));
        };
      });
      $ZodLazy = /* @__PURE__ */ $constructor("$ZodLazy", (inst, def) => {
        $ZodType.init(inst, def);
        defineLazy(inst._zod, "innerType", () => def.getter());
        defineLazy(inst._zod, "pattern", () => inst._zod.innerType._zod.pattern);
        defineLazy(inst._zod, "propValues", () => inst._zod.innerType._zod.propValues);
        defineLazy(inst._zod, "optin", () => inst._zod.innerType._zod.optin);
        defineLazy(inst._zod, "optout", () => inst._zod.innerType._zod.optout);
        inst._zod.parse = (payload, ctx) => {
          const inner = inst._zod.innerType;
          return inner._zod.run(payload, ctx);
        };
      });
      $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
        $ZodCheck.init(inst, def);
        $ZodType.init(inst, def);
        inst._zod.parse = (payload, _) => {
          return payload;
        };
        inst._zod.check = (payload) => {
          const input = payload.value;
          const r = def.fn(input);
          if (r instanceof Promise) {
            return r.then((r2) => handleRefineResult(r2, payload, input, inst));
          }
          handleRefineResult(r, payload, input, inst);
          return;
        };
      });
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ar.js
  function ar_default() {
    return {
      localeError: error()
    };
  }
  var error;
  var init_ar = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ar.js"() {
      init_util();
      error = () => {
        const Sizable = {
          string: { unit: "\u062D\u0631\u0641", verb: "\u0623\u0646 \u064A\u062D\u0648\u064A" },
          file: { unit: "\u0628\u0627\u064A\u062A", verb: "\u0623\u0646 \u064A\u062D\u0648\u064A" },
          array: { unit: "\u0639\u0646\u0635\u0631", verb: "\u0623\u0646 \u064A\u062D\u0648\u064A" },
          set: { unit: "\u0639\u0646\u0635\u0631", verb: "\u0623\u0646 \u064A\u062D\u0648\u064A" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "number";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "array";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u0645\u062F\u062E\u0644",
          email: "\u0628\u0631\u064A\u062F \u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A",
          url: "\u0631\u0627\u0628\u0637",
          emoji: "\u0625\u064A\u0645\u0648\u062C\u064A",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "\u062A\u0627\u0631\u064A\u062E \u0648\u0648\u0642\u062A \u0628\u0645\u0639\u064A\u0627\u0631 ISO",
          date: "\u062A\u0627\u0631\u064A\u062E \u0628\u0645\u0639\u064A\u0627\u0631 ISO",
          time: "\u0648\u0642\u062A \u0628\u0645\u0639\u064A\u0627\u0631 ISO",
          duration: "\u0645\u062F\u0629 \u0628\u0645\u0639\u064A\u0627\u0631 ISO",
          ipv4: "\u0639\u0646\u0648\u0627\u0646 IPv4",
          ipv6: "\u0639\u0646\u0648\u0627\u0646 IPv6",
          cidrv4: "\u0645\u062F\u0649 \u0639\u0646\u0627\u0648\u064A\u0646 \u0628\u0635\u064A\u063A\u0629 IPv4",
          cidrv6: "\u0645\u062F\u0649 \u0639\u0646\u0627\u0648\u064A\u0646 \u0628\u0635\u064A\u063A\u0629 IPv6",
          base64: "\u0646\u064E\u0635 \u0628\u062A\u0631\u0645\u064A\u0632 base64-encoded",
          base64url: "\u0646\u064E\u0635 \u0628\u062A\u0631\u0645\u064A\u0632 base64url-encoded",
          json_string: "\u0646\u064E\u0635 \u0639\u0644\u0649 \u0647\u064A\u0626\u0629 JSON",
          e164: "\u0631\u0642\u0645 \u0647\u0627\u062A\u0641 \u0628\u0645\u0639\u064A\u0627\u0631 E.164",
          jwt: "JWT",
          template_literal: "\u0645\u062F\u062E\u0644"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u0645\u062F\u062E\u0644\u0627\u062A \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644\u0629: \u064A\u0641\u062A\u0631\u0636 \u0625\u062F\u062E\u0627\u0644 ${issue2.expected}\u060C \u0648\u0644\u0643\u0646 \u062A\u0645 \u0625\u062F\u062E\u0627\u0644 ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\u0645\u062F\u062E\u0644\u0627\u062A \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644\u0629: \u064A\u0641\u062A\u0631\u0636 \u0625\u062F\u062E\u0627\u0644 ${stringifyPrimitive(issue2.values[0])}`;
              return `\u0627\u062E\u062A\u064A\u0627\u0631 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644: \u064A\u062A\u0648\u0642\u0639 \u0627\u0646\u062A\u0642\u0627\u0621 \u0623\u062D\u062F \u0647\u0630\u0647 \u0627\u0644\u062E\u064A\u0627\u0631\u0627\u062A: ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return ` \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0644\u0627\u0632\u0645: \u064A\u0641\u062A\u0631\u0636 \u0623\u0646 \u062A\u0643\u0648\u0646 ${issue2.origin ?? "\u0627\u0644\u0642\u064A\u0645\u0629"} ${adj} ${issue2.maximum.toString()} ${sizing.unit ?? "\u0639\u0646\u0635\u0631"}`;
              return `\u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0644\u0627\u0632\u0645: \u064A\u0641\u062A\u0631\u0636 \u0623\u0646 \u062A\u0643\u0648\u0646 ${issue2.origin ?? "\u0627\u0644\u0642\u064A\u0645\u0629"} ${adj} ${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u0623\u0635\u063A\u0631 \u0645\u0646 \u0627\u0644\u0644\u0627\u0632\u0645: \u064A\u0641\u062A\u0631\u0636 \u0644\u0640 ${issue2.origin} \u0623\u0646 \u064A\u0643\u0648\u0646 ${adj} ${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `\u0623\u0635\u063A\u0631 \u0645\u0646 \u0627\u0644\u0644\u0627\u0632\u0645: \u064A\u0641\u062A\u0631\u0636 \u0644\u0640 ${issue2.origin} \u0623\u0646 \u064A\u0643\u0648\u0646 ${adj} ${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `\u0646\u064E\u0635 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0628\u062F\u0623 \u0628\u0640 "${issue2.prefix}"`;
              if (_issue.format === "ends_with")
                return `\u0646\u064E\u0635 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0646\u062A\u0647\u064A \u0628\u0640 "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `\u0646\u064E\u0635 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644: \u064A\u062C\u0628 \u0623\u0646 \u064A\u062A\u0636\u0645\u0651\u064E\u0646 "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `\u0646\u064E\u0635 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0637\u0627\u0628\u0642 \u0627\u0644\u0646\u0645\u0637 ${_issue.pattern}`;
              return `${Nouns[_issue.format] ?? issue2.format} \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644`;
            }
            case "not_multiple_of":
              return `\u0631\u0642\u0645 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0645\u0646 \u0645\u0636\u0627\u0639\u0641\u0627\u062A ${issue2.divisor}`;
            case "unrecognized_keys":
              return `\u0645\u0639\u0631\u0641${issue2.keys.length > 1 ? "\u0627\u062A" : ""} \u063A\u0631\u064A\u0628${issue2.keys.length > 1 ? "\u0629" : ""}: ${joinValues(issue2.keys, "\u060C ")}`;
            case "invalid_key":
              return `\u0645\u0639\u0631\u0641 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644 \u0641\u064A ${issue2.origin}`;
            case "invalid_union":
              return "\u0645\u062F\u062E\u0644 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644";
            case "invalid_element":
              return `\u0645\u062F\u062E\u0644 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644 \u0641\u064A ${issue2.origin}`;
            default:
              return "\u0645\u062F\u062E\u0644 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644";
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/az.js
  function az_default() {
    return {
      localeError: error2()
    };
  }
  var error2;
  var init_az = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/az.js"() {
      init_util();
      error2 = () => {
        const Sizable = {
          string: { unit: "simvol", verb: "olmal\u0131d\u0131r" },
          file: { unit: "bayt", verb: "olmal\u0131d\u0131r" },
          array: { unit: "element", verb: "olmal\u0131d\u0131r" },
          set: { unit: "element", verb: "olmal\u0131d\u0131r" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "number";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "array";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "input",
          email: "email address",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO datetime",
          date: "ISO date",
          time: "ISO time",
          duration: "ISO duration",
          ipv4: "IPv4 address",
          ipv6: "IPv6 address",
          cidrv4: "IPv4 range",
          cidrv6: "IPv6 range",
          base64: "base64-encoded string",
          base64url: "base64url-encoded string",
          json_string: "JSON string",
          e164: "E.164 number",
          jwt: "JWT",
          template_literal: "input"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Yanl\u0131\u015F d\u0259y\u0259r: g\xF6zl\u0259nil\u0259n ${issue2.expected}, daxil olan ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Yanl\u0131\u015F d\u0259y\u0259r: g\xF6zl\u0259nil\u0259n ${stringifyPrimitive(issue2.values[0])}`;
              return `Yanl\u0131\u015F se\xE7im: a\u015Fa\u011F\u0131dak\u0131lardan biri olmal\u0131d\u0131r: ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\xC7ox b\xF6y\xFCk: g\xF6zl\u0259nil\u0259n ${issue2.origin ?? "d\u0259y\u0259r"} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "element"}`;
              return `\xC7ox b\xF6y\xFCk: g\xF6zl\u0259nil\u0259n ${issue2.origin ?? "d\u0259y\u0259r"} ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\xC7ox ki\xE7ik: g\xF6zl\u0259nil\u0259n ${issue2.origin} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              return `\xC7ox ki\xE7ik: g\xF6zl\u0259nil\u0259n ${issue2.origin} ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `Yanl\u0131\u015F m\u0259tn: "${_issue.prefix}" il\u0259 ba\u015Flamal\u0131d\u0131r`;
              if (_issue.format === "ends_with")
                return `Yanl\u0131\u015F m\u0259tn: "${_issue.suffix}" il\u0259 bitm\u0259lidir`;
              if (_issue.format === "includes")
                return `Yanl\u0131\u015F m\u0259tn: "${_issue.includes}" daxil olmal\u0131d\u0131r`;
              if (_issue.format === "regex")
                return `Yanl\u0131\u015F m\u0259tn: ${_issue.pattern} \u015Fablonuna uy\u011Fun olmal\u0131d\u0131r`;
              return `Yanl\u0131\u015F ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `Yanl\u0131\u015F \u0259d\u0259d: ${issue2.divisor} il\u0259 b\xF6l\xFCn\u0259 bil\u0259n olmal\u0131d\u0131r`;
            case "unrecognized_keys":
              return `Tan\u0131nmayan a\xE7ar${issue2.keys.length > 1 ? "lar" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `${issue2.origin} daxilind\u0259 yanl\u0131\u015F a\xE7ar`;
            case "invalid_union":
              return "Yanl\u0131\u015F d\u0259y\u0259r";
            case "invalid_element":
              return `${issue2.origin} daxilind\u0259 yanl\u0131\u015F d\u0259y\u0259r`;
            default:
              return `Yanl\u0131\u015F d\u0259y\u0259r`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/be.js
  function getBelarusianPlural(count, one, few, many) {
    const absCount = Math.abs(count);
    const lastDigit = absCount % 10;
    const lastTwoDigits = absCount % 100;
    if (lastTwoDigits >= 11 && lastTwoDigits <= 19) {
      return many;
    }
    if (lastDigit === 1) {
      return one;
    }
    if (lastDigit >= 2 && lastDigit <= 4) {
      return few;
    }
    return many;
  }
  function be_default() {
    return {
      localeError: error3()
    };
  }
  var error3;
  var init_be = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/be.js"() {
      init_util();
      error3 = () => {
        const Sizable = {
          string: {
            unit: {
              one: "\u0441\u0456\u043C\u0432\u0430\u043B",
              few: "\u0441\u0456\u043C\u0432\u0430\u043B\u044B",
              many: "\u0441\u0456\u043C\u0432\u0430\u043B\u0430\u045E"
            },
            verb: "\u043C\u0435\u0446\u044C"
          },
          array: {
            unit: {
              one: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442",
              few: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u044B",
              many: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u0430\u045E"
            },
            verb: "\u043C\u0435\u0446\u044C"
          },
          set: {
            unit: {
              one: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442",
              few: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u044B",
              many: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u0430\u045E"
            },
            verb: "\u043C\u0435\u0446\u044C"
          },
          file: {
            unit: {
              one: "\u0431\u0430\u0439\u0442",
              few: "\u0431\u0430\u0439\u0442\u044B",
              many: "\u0431\u0430\u0439\u0442\u0430\u045E"
            },
            verb: "\u043C\u0435\u0446\u044C"
          }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "\u043B\u0456\u043A";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "\u043C\u0430\u0441\u0456\u045E";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u0443\u0432\u043E\u0434",
          email: "email \u0430\u0434\u0440\u0430\u0441",
          url: "URL",
          emoji: "\u044D\u043C\u043E\u0434\u0437\u0456",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO \u0434\u0430\u0442\u0430 \u0456 \u0447\u0430\u0441",
          date: "ISO \u0434\u0430\u0442\u0430",
          time: "ISO \u0447\u0430\u0441",
          duration: "ISO \u043F\u0440\u0430\u0446\u044F\u0433\u043B\u0430\u0441\u0446\u044C",
          ipv4: "IPv4 \u0430\u0434\u0440\u0430\u0441",
          ipv6: "IPv6 \u0430\u0434\u0440\u0430\u0441",
          cidrv4: "IPv4 \u0434\u044B\u044F\u043F\u0430\u0437\u043E\u043D",
          cidrv6: "IPv6 \u0434\u044B\u044F\u043F\u0430\u0437\u043E\u043D",
          base64: "\u0440\u0430\u0434\u043E\u043A \u0443 \u0444\u0430\u0440\u043C\u0430\u0446\u0435 base64",
          base64url: "\u0440\u0430\u0434\u043E\u043A \u0443 \u0444\u0430\u0440\u043C\u0430\u0446\u0435 base64url",
          json_string: "JSON \u0440\u0430\u0434\u043E\u043A",
          e164: "\u043D\u0443\u043C\u0430\u0440 E.164",
          jwt: "JWT",
          template_literal: "\u0443\u0432\u043E\u0434"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u045E\u0432\u043E\u0434: \u0447\u0430\u043A\u0430\u045E\u0441\u044F ${issue2.expected}, \u0430\u0442\u0440\u044B\u043C\u0430\u043D\u0430 ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u045E\u0432\u043E\u0434: \u0447\u0430\u043A\u0430\u043B\u0430\u0441\u044F ${stringifyPrimitive(issue2.values[0])}`;
              return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u0432\u0430\u0440\u044B\u044F\u043D\u0442: \u0447\u0430\u043A\u0430\u045E\u0441\u044F \u0430\u0434\u0437\u0456\u043D \u0437 ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                const maxValue = Number(issue2.maximum);
                const unit = getBelarusianPlural(maxValue, sizing.unit.one, sizing.unit.few, sizing.unit.many);
                return `\u0417\u0430\u043D\u0430\u0434\u0442\u0430 \u0432\u044F\u043B\u0456\u043A\u0456: \u0447\u0430\u043A\u0430\u043B\u0430\u0441\u044F, \u0448\u0442\u043E ${issue2.origin ?? "\u0437\u043D\u0430\u0447\u044D\u043D\u043D\u0435"} \u043F\u0430\u0432\u0456\u043D\u043D\u0430 ${sizing.verb} ${adj}${issue2.maximum.toString()} ${unit}`;
              }
              return `\u0417\u0430\u043D\u0430\u0434\u0442\u0430 \u0432\u044F\u043B\u0456\u043A\u0456: \u0447\u0430\u043A\u0430\u043B\u0430\u0441\u044F, \u0448\u0442\u043E ${issue2.origin ?? "\u0437\u043D\u0430\u0447\u044D\u043D\u043D\u0435"} \u043F\u0430\u0432\u0456\u043D\u043D\u0430 \u0431\u044B\u0446\u044C ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                const minValue = Number(issue2.minimum);
                const unit = getBelarusianPlural(minValue, sizing.unit.one, sizing.unit.few, sizing.unit.many);
                return `\u0417\u0430\u043D\u0430\u0434\u0442\u0430 \u043C\u0430\u043B\u044B: \u0447\u0430\u043A\u0430\u043B\u0430\u0441\u044F, \u0448\u0442\u043E ${issue2.origin} \u043F\u0430\u0432\u0456\u043D\u043D\u0430 ${sizing.verb} ${adj}${issue2.minimum.toString()} ${unit}`;
              }
              return `\u0417\u0430\u043D\u0430\u0434\u0442\u0430 \u043C\u0430\u043B\u044B: \u0447\u0430\u043A\u0430\u043B\u0430\u0441\u044F, \u0448\u0442\u043E ${issue2.origin} \u043F\u0430\u0432\u0456\u043D\u043D\u0430 \u0431\u044B\u0446\u044C ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u0440\u0430\u0434\u043E\u043A: \u043F\u0430\u0432\u0456\u043D\u0435\u043D \u043F\u0430\u0447\u044B\u043D\u0430\u0446\u0446\u0430 \u0437 "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u0440\u0430\u0434\u043E\u043A: \u043F\u0430\u0432\u0456\u043D\u0435\u043D \u0437\u0430\u043A\u0430\u043D\u0447\u0432\u0430\u0446\u0446\u0430 \u043D\u0430 "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u0440\u0430\u0434\u043E\u043A: \u043F\u0430\u0432\u0456\u043D\u0435\u043D \u0437\u043C\u044F\u0448\u0447\u0430\u0446\u044C "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u0440\u0430\u0434\u043E\u043A: \u043F\u0430\u0432\u0456\u043D\u0435\u043D \u0430\u0434\u043F\u0430\u0432\u044F\u0434\u0430\u0446\u044C \u0448\u0430\u0431\u043B\u043E\u043D\u0443 ${_issue.pattern}`;
              return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u043B\u0456\u043A: \u043F\u0430\u0432\u0456\u043D\u0435\u043D \u0431\u044B\u0446\u044C \u043A\u0440\u0430\u0442\u043D\u044B\u043C ${issue2.divisor}`;
            case "unrecognized_keys":
              return `\u041D\u0435\u0440\u0430\u0441\u043F\u0430\u0437\u043D\u0430\u043D\u044B ${issue2.keys.length > 1 ? "\u043A\u043B\u044E\u0447\u044B" : "\u043A\u043B\u044E\u0447"}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u043A\u043B\u044E\u0447 \u0443 ${issue2.origin}`;
            case "invalid_union":
              return "\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u045E\u0432\u043E\u0434";
            case "invalid_element":
              return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u0430\u0435 \u0437\u043D\u0430\u0447\u044D\u043D\u043D\u0435 \u045E ${issue2.origin}`;
            default:
              return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u045E\u0432\u043E\u0434`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ca.js
  function ca_default() {
    return {
      localeError: error4()
    };
  }
  var error4;
  var init_ca = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ca.js"() {
      init_util();
      error4 = () => {
        const Sizable = {
          string: { unit: "car\xE0cters", verb: "contenir" },
          file: { unit: "bytes", verb: "contenir" },
          array: { unit: "elements", verb: "contenir" },
          set: { unit: "elements", verb: "contenir" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "number";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "array";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "entrada",
          email: "adre\xE7a electr\xF2nica",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "data i hora ISO",
          date: "data ISO",
          time: "hora ISO",
          duration: "durada ISO",
          ipv4: "adre\xE7a IPv4",
          ipv6: "adre\xE7a IPv6",
          cidrv4: "rang IPv4",
          cidrv6: "rang IPv6",
          base64: "cadena codificada en base64",
          base64url: "cadena codificada en base64url",
          json_string: "cadena JSON",
          e164: "n\xFAmero E.164",
          jwt: "JWT",
          template_literal: "entrada"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Tipus inv\xE0lid: s'esperava ${issue2.expected}, s'ha rebut ${parsedType4(issue2.input)}`;
            // return `Tipus invàlid: s'esperava ${issue.expected}, s'ha rebut ${util.getParsedType(issue.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Valor inv\xE0lid: s'esperava ${stringifyPrimitive(issue2.values[0])}`;
              return `Opci\xF3 inv\xE0lida: s'esperava una de ${joinValues(issue2.values, " o ")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "com a m\xE0xim" : "menys de";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Massa gran: s'esperava que ${issue2.origin ?? "el valor"} contingu\xE9s ${adj} ${issue2.maximum.toString()} ${sizing.unit ?? "elements"}`;
              return `Massa gran: s'esperava que ${issue2.origin ?? "el valor"} fos ${adj} ${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? "com a m\xEDnim" : "m\xE9s de";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Massa petit: s'esperava que ${issue2.origin} contingu\xE9s ${adj} ${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `Massa petit: s'esperava que ${issue2.origin} fos ${adj} ${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `Format inv\xE0lid: ha de comen\xE7ar amb "${_issue.prefix}"`;
              }
              if (_issue.format === "ends_with")
                return `Format inv\xE0lid: ha d'acabar amb "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Format inv\xE0lid: ha d'incloure "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Format inv\xE0lid: ha de coincidir amb el patr\xF3 ${_issue.pattern}`;
              return `Format inv\xE0lid per a ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `N\xFAmero inv\xE0lid: ha de ser m\xFAltiple de ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Clau${issue2.keys.length > 1 ? "s" : ""} no reconeguda${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Clau inv\xE0lida a ${issue2.origin}`;
            case "invalid_union":
              return "Entrada inv\xE0lida";
            // Could also be "Tipus d'unió invàlid" but "Entrada invàlida" is more general
            case "invalid_element":
              return `Element inv\xE0lid a ${issue2.origin}`;
            default:
              return `Entrada inv\xE0lida`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/cs.js
  function cs_default() {
    return {
      localeError: error5()
    };
  }
  var error5;
  var init_cs = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/cs.js"() {
      init_util();
      error5 = () => {
        const Sizable = {
          string: { unit: "znak\u016F", verb: "m\xEDt" },
          file: { unit: "bajt\u016F", verb: "m\xEDt" },
          array: { unit: "prvk\u016F", verb: "m\xEDt" },
          set: { unit: "prvk\u016F", verb: "m\xEDt" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "\u010D\xEDslo";
            }
            case "string": {
              return "\u0159et\u011Bzec";
            }
            case "boolean": {
              return "boolean";
            }
            case "bigint": {
              return "bigint";
            }
            case "function": {
              return "funkce";
            }
            case "symbol": {
              return "symbol";
            }
            case "undefined": {
              return "undefined";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "pole";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "regul\xE1rn\xED v\xFDraz",
          email: "e-mailov\xE1 adresa",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "datum a \u010Das ve form\xE1tu ISO",
          date: "datum ve form\xE1tu ISO",
          time: "\u010Das ve form\xE1tu ISO",
          duration: "doba trv\xE1n\xED ISO",
          ipv4: "IPv4 adresa",
          ipv6: "IPv6 adresa",
          cidrv4: "rozsah IPv4",
          cidrv6: "rozsah IPv6",
          base64: "\u0159et\u011Bzec zak\xF3dovan\xFD ve form\xE1tu base64",
          base64url: "\u0159et\u011Bzec zak\xF3dovan\xFD ve form\xE1tu base64url",
          json_string: "\u0159et\u011Bzec ve form\xE1tu JSON",
          e164: "\u010D\xEDslo E.164",
          jwt: "JWT",
          template_literal: "vstup"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Neplatn\xFD vstup: o\u010Dek\xE1v\xE1no ${issue2.expected}, obdr\u017Eeno ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Neplatn\xFD vstup: o\u010Dek\xE1v\xE1no ${stringifyPrimitive(issue2.values[0])}`;
              return `Neplatn\xE1 mo\u017Enost: o\u010Dek\xE1v\xE1na jedna z hodnot ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Hodnota je p\u0159\xEDli\u0161 velk\xE1: ${issue2.origin ?? "hodnota"} mus\xED m\xEDt ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "prvk\u016F"}`;
              }
              return `Hodnota je p\u0159\xEDli\u0161 velk\xE1: ${issue2.origin ?? "hodnota"} mus\xED b\xFDt ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Hodnota je p\u0159\xEDli\u0161 mal\xE1: ${issue2.origin ?? "hodnota"} mus\xED m\xEDt ${adj}${issue2.minimum.toString()} ${sizing.unit ?? "prvk\u016F"}`;
              }
              return `Hodnota je p\u0159\xEDli\u0161 mal\xE1: ${issue2.origin ?? "hodnota"} mus\xED b\xFDt ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `Neplatn\xFD \u0159et\u011Bzec: mus\xED za\u010D\xEDnat na "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `Neplatn\xFD \u0159et\u011Bzec: mus\xED kon\u010Dit na "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Neplatn\xFD \u0159et\u011Bzec: mus\xED obsahovat "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Neplatn\xFD \u0159et\u011Bzec: mus\xED odpov\xEDdat vzoru ${_issue.pattern}`;
              return `Neplatn\xFD form\xE1t ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `Neplatn\xE9 \u010D\xEDslo: mus\xED b\xFDt n\xE1sobkem ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Nezn\xE1m\xE9 kl\xED\u010De: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Neplatn\xFD kl\xED\u010D v ${issue2.origin}`;
            case "invalid_union":
              return "Neplatn\xFD vstup";
            case "invalid_element":
              return `Neplatn\xE1 hodnota v ${issue2.origin}`;
            default:
              return `Neplatn\xFD vstup`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/de.js
  function de_default() {
    return {
      localeError: error6()
    };
  }
  var error6;
  var init_de = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/de.js"() {
      init_util();
      error6 = () => {
        const Sizable = {
          string: { unit: "Zeichen", verb: "zu haben" },
          file: { unit: "Bytes", verb: "zu haben" },
          array: { unit: "Elemente", verb: "zu haben" },
          set: { unit: "Elemente", verb: "zu haben" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "Zahl";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "Array";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "Eingabe",
          email: "E-Mail-Adresse",
          url: "URL",
          emoji: "Emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO-Datum und -Uhrzeit",
          date: "ISO-Datum",
          time: "ISO-Uhrzeit",
          duration: "ISO-Dauer",
          ipv4: "IPv4-Adresse",
          ipv6: "IPv6-Adresse",
          cidrv4: "IPv4-Bereich",
          cidrv6: "IPv6-Bereich",
          base64: "Base64-codierter String",
          base64url: "Base64-URL-codierter String",
          json_string: "JSON-String",
          e164: "E.164-Nummer",
          jwt: "JWT",
          template_literal: "Eingabe"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Ung\xFCltige Eingabe: erwartet ${issue2.expected}, erhalten ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Ung\xFCltige Eingabe: erwartet ${stringifyPrimitive(issue2.values[0])}`;
              return `Ung\xFCltige Option: erwartet eine von ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Zu gro\xDF: erwartet, dass ${issue2.origin ?? "Wert"} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "Elemente"} hat`;
              return `Zu gro\xDF: erwartet, dass ${issue2.origin ?? "Wert"} ${adj}${issue2.maximum.toString()} ist`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Zu klein: erwartet, dass ${issue2.origin} ${adj}${issue2.minimum.toString()} ${sizing.unit} hat`;
              }
              return `Zu klein: erwartet, dass ${issue2.origin} ${adj}${issue2.minimum.toString()} ist`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `Ung\xFCltiger String: muss mit "${_issue.prefix}" beginnen`;
              if (_issue.format === "ends_with")
                return `Ung\xFCltiger String: muss mit "${_issue.suffix}" enden`;
              if (_issue.format === "includes")
                return `Ung\xFCltiger String: muss "${_issue.includes}" enthalten`;
              if (_issue.format === "regex")
                return `Ung\xFCltiger String: muss dem Muster ${_issue.pattern} entsprechen`;
              return `Ung\xFCltig: ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `Ung\xFCltige Zahl: muss ein Vielfaches von ${issue2.divisor} sein`;
            case "unrecognized_keys":
              return `${issue2.keys.length > 1 ? "Unbekannte Schl\xFCssel" : "Unbekannter Schl\xFCssel"}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Ung\xFCltiger Schl\xFCssel in ${issue2.origin}`;
            case "invalid_union":
              return "Ung\xFCltige Eingabe";
            case "invalid_element":
              return `Ung\xFCltiger Wert in ${issue2.origin}`;
            default:
              return `Ung\xFCltige Eingabe`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/en.js
  function en_default() {
    return {
      localeError: error7()
    };
  }
  var parsedType, error7;
  var init_en = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/en.js"() {
      init_util();
      parsedType = (data) => {
        const t = typeof data;
        switch (t) {
          case "number": {
            return Number.isNaN(data) ? "NaN" : "number";
          }
          case "object": {
            if (Array.isArray(data)) {
              return "array";
            }
            if (data === null) {
              return "null";
            }
            if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
              return data.constructor.name;
            }
          }
        }
        return t;
      };
      error7 = () => {
        const Sizable = {
          string: { unit: "characters", verb: "to have" },
          file: { unit: "bytes", verb: "to have" },
          array: { unit: "items", verb: "to have" },
          set: { unit: "items", verb: "to have" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const Nouns = {
          regex: "input",
          email: "email address",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO datetime",
          date: "ISO date",
          time: "ISO time",
          duration: "ISO duration",
          ipv4: "IPv4 address",
          ipv6: "IPv6 address",
          cidrv4: "IPv4 range",
          cidrv6: "IPv6 range",
          base64: "base64-encoded string",
          base64url: "base64url-encoded string",
          json_string: "JSON string",
          e164: "E.164 number",
          jwt: "JWT",
          template_literal: "input"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Invalid input: expected ${issue2.expected}, received ${parsedType(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Invalid input: expected ${stringifyPrimitive(issue2.values[0])}`;
              return `Invalid option: expected one of ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Too big: expected ${issue2.origin ?? "value"} to have ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elements"}`;
              return `Too big: expected ${issue2.origin ?? "value"} to be ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Too small: expected ${issue2.origin} to have ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `Too small: expected ${issue2.origin} to be ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `Invalid string: must start with "${_issue.prefix}"`;
              }
              if (_issue.format === "ends_with")
                return `Invalid string: must end with "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Invalid string: must include "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Invalid string: must match pattern ${_issue.pattern}`;
              return `Invalid ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `Invalid number: must be a multiple of ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Unrecognized key${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Invalid key in ${issue2.origin}`;
            case "invalid_union":
              return "Invalid input";
            case "invalid_element":
              return `Invalid value in ${issue2.origin}`;
            default:
              return `Invalid input`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/eo.js
  function eo_default() {
    return {
      localeError: error8()
    };
  }
  var parsedType2, error8;
  var init_eo = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/eo.js"() {
      init_util();
      parsedType2 = (data) => {
        const t = typeof data;
        switch (t) {
          case "number": {
            return Number.isNaN(data) ? "NaN" : "nombro";
          }
          case "object": {
            if (Array.isArray(data)) {
              return "tabelo";
            }
            if (data === null) {
              return "senvalora";
            }
            if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
              return data.constructor.name;
            }
          }
        }
        return t;
      };
      error8 = () => {
        const Sizable = {
          string: { unit: "karaktrojn", verb: "havi" },
          file: { unit: "bajtojn", verb: "havi" },
          array: { unit: "elementojn", verb: "havi" },
          set: { unit: "elementojn", verb: "havi" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const Nouns = {
          regex: "enigo",
          email: "retadreso",
          url: "URL",
          emoji: "emo\u011Dio",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO-datotempo",
          date: "ISO-dato",
          time: "ISO-tempo",
          duration: "ISO-da\u016Dro",
          ipv4: "IPv4-adreso",
          ipv6: "IPv6-adreso",
          cidrv4: "IPv4-rango",
          cidrv6: "IPv6-rango",
          base64: "64-ume kodita karaktraro",
          base64url: "URL-64-ume kodita karaktraro",
          json_string: "JSON-karaktraro",
          e164: "E.164-nombro",
          jwt: "JWT",
          template_literal: "enigo"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Nevalida enigo: atendi\u011Dis ${issue2.expected}, ricevi\u011Dis ${parsedType2(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Nevalida enigo: atendi\u011Dis ${stringifyPrimitive(issue2.values[0])}`;
              return `Nevalida opcio: atendi\u011Dis unu el ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Tro granda: atendi\u011Dis ke ${issue2.origin ?? "valoro"} havu ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementojn"}`;
              return `Tro granda: atendi\u011Dis ke ${issue2.origin ?? "valoro"} havu ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Tro malgranda: atendi\u011Dis ke ${issue2.origin} havu ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `Tro malgranda: atendi\u011Dis ke ${issue2.origin} estu ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `Nevalida karaktraro: devas komenci\u011Di per "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `Nevalida karaktraro: devas fini\u011Di per "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Nevalida karaktraro: devas inkluzivi "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Nevalida karaktraro: devas kongrui kun la modelo ${_issue.pattern}`;
              return `Nevalida ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `Nevalida nombro: devas esti oblo de ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Nekonata${issue2.keys.length > 1 ? "j" : ""} \u015Dlosilo${issue2.keys.length > 1 ? "j" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Nevalida \u015Dlosilo en ${issue2.origin}`;
            case "invalid_union":
              return "Nevalida enigo";
            case "invalid_element":
              return `Nevalida valoro en ${issue2.origin}`;
            default:
              return `Nevalida enigo`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/es.js
  function es_default() {
    return {
      localeError: error9()
    };
  }
  var error9;
  var init_es = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/es.js"() {
      init_util();
      error9 = () => {
        const Sizable = {
          string: { unit: "caracteres", verb: "tener" },
          file: { unit: "bytes", verb: "tener" },
          array: { unit: "elementos", verb: "tener" },
          set: { unit: "elementos", verb: "tener" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "n\xFAmero";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "arreglo";
              }
              if (data === null) {
                return "nulo";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "entrada",
          email: "direcci\xF3n de correo electr\xF3nico",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "fecha y hora ISO",
          date: "fecha ISO",
          time: "hora ISO",
          duration: "duraci\xF3n ISO",
          ipv4: "direcci\xF3n IPv4",
          ipv6: "direcci\xF3n IPv6",
          cidrv4: "rango IPv4",
          cidrv6: "rango IPv6",
          base64: "cadena codificada en base64",
          base64url: "URL codificada en base64",
          json_string: "cadena JSON",
          e164: "n\xFAmero E.164",
          jwt: "JWT",
          template_literal: "entrada"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Entrada inv\xE1lida: se esperaba ${issue2.expected}, recibido ${parsedType4(issue2.input)}`;
            // return `Entrada inválida: se esperaba ${issue.expected}, recibido ${util.getParsedType(issue.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Entrada inv\xE1lida: se esperaba ${stringifyPrimitive(issue2.values[0])}`;
              return `Opci\xF3n inv\xE1lida: se esperaba una de ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Demasiado grande: se esperaba que ${issue2.origin ?? "valor"} tuviera ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementos"}`;
              return `Demasiado grande: se esperaba que ${issue2.origin ?? "valor"} fuera ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Demasiado peque\xF1o: se esperaba que ${issue2.origin} tuviera ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `Demasiado peque\xF1o: se esperaba que ${issue2.origin} fuera ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `Cadena inv\xE1lida: debe comenzar con "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `Cadena inv\xE1lida: debe terminar en "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Cadena inv\xE1lida: debe incluir "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Cadena inv\xE1lida: debe coincidir con el patr\xF3n ${_issue.pattern}`;
              return `Inv\xE1lido ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `N\xFAmero inv\xE1lido: debe ser m\xFAltiplo de ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Llave${issue2.keys.length > 1 ? "s" : ""} desconocida${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Llave inv\xE1lida en ${issue2.origin}`;
            case "invalid_union":
              return "Entrada inv\xE1lida";
            case "invalid_element":
              return `Valor inv\xE1lido en ${issue2.origin}`;
            default:
              return `Entrada inv\xE1lida`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/fa.js
  function fa_default() {
    return {
      localeError: error10()
    };
  }
  var error10;
  var init_fa = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/fa.js"() {
      init_util();
      error10 = () => {
        const Sizable = {
          string: { unit: "\u06A9\u0627\u0631\u0627\u06A9\u062A\u0631", verb: "\u062F\u0627\u0634\u062A\u0647 \u0628\u0627\u0634\u062F" },
          file: { unit: "\u0628\u0627\u06CC\u062A", verb: "\u062F\u0627\u0634\u062A\u0647 \u0628\u0627\u0634\u062F" },
          array: { unit: "\u0622\u06CC\u062A\u0645", verb: "\u062F\u0627\u0634\u062A\u0647 \u0628\u0627\u0634\u062F" },
          set: { unit: "\u0622\u06CC\u062A\u0645", verb: "\u062F\u0627\u0634\u062A\u0647 \u0628\u0627\u0634\u062F" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "\u0639\u062F\u062F";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "\u0622\u0631\u0627\u06CC\u0647";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u0648\u0631\u0648\u062F\u06CC",
          email: "\u0622\u062F\u0631\u0633 \u0627\u06CC\u0645\u06CC\u0644",
          url: "URL",
          emoji: "\u0627\u06CC\u0645\u0648\u062C\u06CC",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "\u062A\u0627\u0631\u06CC\u062E \u0648 \u0632\u0645\u0627\u0646 \u0627\u06CC\u0632\u0648",
          date: "\u062A\u0627\u0631\u06CC\u062E \u0627\u06CC\u0632\u0648",
          time: "\u0632\u0645\u0627\u0646 \u0627\u06CC\u0632\u0648",
          duration: "\u0645\u062F\u062A \u0632\u0645\u0627\u0646 \u0627\u06CC\u0632\u0648",
          ipv4: "IPv4 \u0622\u062F\u0631\u0633",
          ipv6: "IPv6 \u0622\u062F\u0631\u0633",
          cidrv4: "IPv4 \u062F\u0627\u0645\u0646\u0647",
          cidrv6: "IPv6 \u062F\u0627\u0645\u0646\u0647",
          base64: "base64-encoded \u0631\u0634\u062A\u0647",
          base64url: "base64url-encoded \u0631\u0634\u062A\u0647",
          json_string: "JSON \u0631\u0634\u062A\u0647",
          e164: "E.164 \u0639\u062F\u062F",
          jwt: "JWT",
          template_literal: "\u0648\u0631\u0648\u062F\u06CC"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u0648\u0631\u0648\u062F\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0645\u06CC\u200C\u0628\u0627\u06CC\u0633\u062A ${issue2.expected} \u0645\u06CC\u200C\u0628\u0648\u062F\u060C ${parsedType4(issue2.input)} \u062F\u0631\u06CC\u0627\u0641\u062A \u0634\u062F`;
            case "invalid_value":
              if (issue2.values.length === 1) {
                return `\u0648\u0631\u0648\u062F\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0645\u06CC\u200C\u0628\u0627\u06CC\u0633\u062A ${stringifyPrimitive(issue2.values[0])} \u0645\u06CC\u200C\u0628\u0648\u062F`;
              }
              return `\u06AF\u0632\u06CC\u0646\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0645\u06CC\u200C\u0628\u0627\u06CC\u0633\u062A \u06CC\u06A9\u06CC \u0627\u0632 ${joinValues(issue2.values, "|")} \u0645\u06CC\u200C\u0628\u0648\u062F`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u062E\u06CC\u0644\u06CC \u0628\u0632\u0631\u06AF: ${issue2.origin ?? "\u0645\u0642\u062F\u0627\u0631"} \u0628\u0627\u06CC\u062F ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u0639\u0646\u0635\u0631"} \u0628\u0627\u0634\u062F`;
              }
              return `\u062E\u06CC\u0644\u06CC \u0628\u0632\u0631\u06AF: ${issue2.origin ?? "\u0645\u0642\u062F\u0627\u0631"} \u0628\u0627\u06CC\u062F ${adj}${issue2.maximum.toString()} \u0628\u0627\u0634\u062F`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u062E\u06CC\u0644\u06CC \u06A9\u0648\u0686\u06A9: ${issue2.origin} \u0628\u0627\u06CC\u062F ${adj}${issue2.minimum.toString()} ${sizing.unit} \u0628\u0627\u0634\u062F`;
              }
              return `\u062E\u06CC\u0644\u06CC \u06A9\u0648\u0686\u06A9: ${issue2.origin} \u0628\u0627\u06CC\u062F ${adj}${issue2.minimum.toString()} \u0628\u0627\u0634\u062F`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `\u0631\u0634\u062A\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0628\u0627\u06CC\u062F \u0628\u0627 "${_issue.prefix}" \u0634\u0631\u0648\u0639 \u0634\u0648\u062F`;
              }
              if (_issue.format === "ends_with") {
                return `\u0631\u0634\u062A\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0628\u0627\u06CC\u062F \u0628\u0627 "${_issue.suffix}" \u062A\u0645\u0627\u0645 \u0634\u0648\u062F`;
              }
              if (_issue.format === "includes") {
                return `\u0631\u0634\u062A\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0628\u0627\u06CC\u062F \u0634\u0627\u0645\u0644 "${_issue.includes}" \u0628\u0627\u0634\u062F`;
              }
              if (_issue.format === "regex") {
                return `\u0631\u0634\u062A\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0628\u0627\u06CC\u062F \u0628\u0627 \u0627\u0644\u06AF\u0648\u06CC ${_issue.pattern} \u0645\u0637\u0627\u0628\u0642\u062A \u062F\u0627\u0634\u062A\u0647 \u0628\u0627\u0634\u062F`;
              }
              return `${Nouns[_issue.format] ?? issue2.format} \u0646\u0627\u0645\u0639\u062A\u0628\u0631`;
            }
            case "not_multiple_of":
              return `\u0639\u062F\u062F \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0628\u0627\u06CC\u062F \u0645\u0636\u0631\u0628 ${issue2.divisor} \u0628\u0627\u0634\u062F`;
            case "unrecognized_keys":
              return `\u06A9\u0644\u06CC\u062F${issue2.keys.length > 1 ? "\u0647\u0627\u06CC" : ""} \u0646\u0627\u0634\u0646\u0627\u0633: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `\u06A9\u0644\u06CC\u062F \u0646\u0627\u0634\u0646\u0627\u0633 \u062F\u0631 ${issue2.origin}`;
            case "invalid_union":
              return `\u0648\u0631\u0648\u062F\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631`;
            case "invalid_element":
              return `\u0645\u0642\u062F\u0627\u0631 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u062F\u0631 ${issue2.origin}`;
            default:
              return `\u0648\u0631\u0648\u062F\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/fi.js
  function fi_default() {
    return {
      localeError: error11()
    };
  }
  var error11;
  var init_fi = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/fi.js"() {
      init_util();
      error11 = () => {
        const Sizable = {
          string: { unit: "merkki\xE4", subject: "merkkijonon" },
          file: { unit: "tavua", subject: "tiedoston" },
          array: { unit: "alkiota", subject: "listan" },
          set: { unit: "alkiota", subject: "joukon" },
          number: { unit: "", subject: "luvun" },
          bigint: { unit: "", subject: "suuren kokonaisluvun" },
          int: { unit: "", subject: "kokonaisluvun" },
          date: { unit: "", subject: "p\xE4iv\xE4m\xE4\xE4r\xE4n" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "number";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "array";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "s\xE4\xE4nn\xF6llinen lauseke",
          email: "s\xE4hk\xF6postiosoite",
          url: "URL-osoite",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO-aikaleima",
          date: "ISO-p\xE4iv\xE4m\xE4\xE4r\xE4",
          time: "ISO-aika",
          duration: "ISO-kesto",
          ipv4: "IPv4-osoite",
          ipv6: "IPv6-osoite",
          cidrv4: "IPv4-alue",
          cidrv6: "IPv6-alue",
          base64: "base64-koodattu merkkijono",
          base64url: "base64url-koodattu merkkijono",
          json_string: "JSON-merkkijono",
          e164: "E.164-luku",
          jwt: "JWT",
          template_literal: "templaattimerkkijono"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Virheellinen tyyppi: odotettiin ${issue2.expected}, oli ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Virheellinen sy\xF6te: t\xE4ytyy olla ${stringifyPrimitive(issue2.values[0])}`;
              return `Virheellinen valinta: t\xE4ytyy olla yksi seuraavista: ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Liian suuri: ${sizing.subject} t\xE4ytyy olla ${adj}${issue2.maximum.toString()} ${sizing.unit}`.trim();
              }
              return `Liian suuri: arvon t\xE4ytyy olla ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Liian pieni: ${sizing.subject} t\xE4ytyy olla ${adj}${issue2.minimum.toString()} ${sizing.unit}`.trim();
              }
              return `Liian pieni: arvon t\xE4ytyy olla ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `Virheellinen sy\xF6te: t\xE4ytyy alkaa "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `Virheellinen sy\xF6te: t\xE4ytyy loppua "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Virheellinen sy\xF6te: t\xE4ytyy sis\xE4lt\xE4\xE4 "${_issue.includes}"`;
              if (_issue.format === "regex") {
                return `Virheellinen sy\xF6te: t\xE4ytyy vastata s\xE4\xE4nn\xF6llist\xE4 lauseketta ${_issue.pattern}`;
              }
              return `Virheellinen ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `Virheellinen luku: t\xE4ytyy olla luvun ${issue2.divisor} monikerta`;
            case "unrecognized_keys":
              return `${issue2.keys.length > 1 ? "Tuntemattomat avaimet" : "Tuntematon avain"}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return "Virheellinen avain tietueessa";
            case "invalid_union":
              return "Virheellinen unioni";
            case "invalid_element":
              return "Virheellinen arvo joukossa";
            default:
              return `Virheellinen sy\xF6te`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/fr.js
  function fr_default() {
    return {
      localeError: error12()
    };
  }
  var error12;
  var init_fr = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/fr.js"() {
      init_util();
      error12 = () => {
        const Sizable = {
          string: { unit: "caract\xE8res", verb: "avoir" },
          file: { unit: "octets", verb: "avoir" },
          array: { unit: "\xE9l\xE9ments", verb: "avoir" },
          set: { unit: "\xE9l\xE9ments", verb: "avoir" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "nombre";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "tableau";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "entr\xE9e",
          email: "adresse e-mail",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "date et heure ISO",
          date: "date ISO",
          time: "heure ISO",
          duration: "dur\xE9e ISO",
          ipv4: "adresse IPv4",
          ipv6: "adresse IPv6",
          cidrv4: "plage IPv4",
          cidrv6: "plage IPv6",
          base64: "cha\xEEne encod\xE9e en base64",
          base64url: "cha\xEEne encod\xE9e en base64url",
          json_string: "cha\xEEne JSON",
          e164: "num\xE9ro E.164",
          jwt: "JWT",
          template_literal: "entr\xE9e"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Entr\xE9e invalide : ${issue2.expected} attendu, ${parsedType4(issue2.input)} re\xE7u`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Entr\xE9e invalide : ${stringifyPrimitive(issue2.values[0])} attendu`;
              return `Option invalide : une valeur parmi ${joinValues(issue2.values, "|")} attendue`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Trop grand : ${issue2.origin ?? "valeur"} doit ${sizing.verb} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\xE9l\xE9ment(s)"}`;
              return `Trop grand : ${issue2.origin ?? "valeur"} doit \xEAtre ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Trop petit : ${issue2.origin} doit ${sizing.verb} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `Trop petit : ${issue2.origin} doit \xEAtre ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `Cha\xEEne invalide : doit commencer par "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `Cha\xEEne invalide : doit se terminer par "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Cha\xEEne invalide : doit inclure "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Cha\xEEne invalide : doit correspondre au mod\xE8le ${_issue.pattern}`;
              return `${Nouns[_issue.format] ?? issue2.format} invalide`;
            }
            case "not_multiple_of":
              return `Nombre invalide : doit \xEAtre un multiple de ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Cl\xE9${issue2.keys.length > 1 ? "s" : ""} non reconnue${issue2.keys.length > 1 ? "s" : ""} : ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Cl\xE9 invalide dans ${issue2.origin}`;
            case "invalid_union":
              return "Entr\xE9e invalide";
            case "invalid_element":
              return `Valeur invalide dans ${issue2.origin}`;
            default:
              return `Entr\xE9e invalide`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/fr-CA.js
  function fr_CA_default() {
    return {
      localeError: error13()
    };
  }
  var error13;
  var init_fr_CA = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/fr-CA.js"() {
      init_util();
      error13 = () => {
        const Sizable = {
          string: { unit: "caract\xE8res", verb: "avoir" },
          file: { unit: "octets", verb: "avoir" },
          array: { unit: "\xE9l\xE9ments", verb: "avoir" },
          set: { unit: "\xE9l\xE9ments", verb: "avoir" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "number";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "array";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "entr\xE9e",
          email: "adresse courriel",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "date-heure ISO",
          date: "date ISO",
          time: "heure ISO",
          duration: "dur\xE9e ISO",
          ipv4: "adresse IPv4",
          ipv6: "adresse IPv6",
          cidrv4: "plage IPv4",
          cidrv6: "plage IPv6",
          base64: "cha\xEEne encod\xE9e en base64",
          base64url: "cha\xEEne encod\xE9e en base64url",
          json_string: "cha\xEEne JSON",
          e164: "num\xE9ro E.164",
          jwt: "JWT",
          template_literal: "entr\xE9e"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Entr\xE9e invalide : attendu ${issue2.expected}, re\xE7u ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Entr\xE9e invalide : attendu ${stringifyPrimitive(issue2.values[0])}`;
              return `Option invalide : attendu l'une des valeurs suivantes ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "\u2264" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Trop grand : attendu que ${issue2.origin ?? "la valeur"} ait ${adj}${issue2.maximum.toString()} ${sizing.unit}`;
              return `Trop grand : attendu que ${issue2.origin ?? "la valeur"} soit ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? "\u2265" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Trop petit : attendu que ${issue2.origin} ait ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `Trop petit : attendu que ${issue2.origin} soit ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `Cha\xEEne invalide : doit commencer par "${_issue.prefix}"`;
              }
              if (_issue.format === "ends_with")
                return `Cha\xEEne invalide : doit se terminer par "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Cha\xEEne invalide : doit inclure "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Cha\xEEne invalide : doit correspondre au motif ${_issue.pattern}`;
              return `${Nouns[_issue.format] ?? issue2.format} invalide`;
            }
            case "not_multiple_of":
              return `Nombre invalide : doit \xEAtre un multiple de ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Cl\xE9${issue2.keys.length > 1 ? "s" : ""} non reconnue${issue2.keys.length > 1 ? "s" : ""} : ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Cl\xE9 invalide dans ${issue2.origin}`;
            case "invalid_union":
              return "Entr\xE9e invalide";
            case "invalid_element":
              return `Valeur invalide dans ${issue2.origin}`;
            default:
              return `Entr\xE9e invalide`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/he.js
  function he_default() {
    return {
      localeError: error14()
    };
  }
  var error14;
  var init_he = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/he.js"() {
      init_util();
      error14 = () => {
        const Sizable = {
          string: { unit: "\u05D0\u05D5\u05EA\u05D9\u05D5\u05EA", verb: "\u05DC\u05DB\u05DC\u05D5\u05DC" },
          file: { unit: "\u05D1\u05D9\u05D9\u05D8\u05D9\u05DD", verb: "\u05DC\u05DB\u05DC\u05D5\u05DC" },
          array: { unit: "\u05E4\u05E8\u05D9\u05D8\u05D9\u05DD", verb: "\u05DC\u05DB\u05DC\u05D5\u05DC" },
          set: { unit: "\u05E4\u05E8\u05D9\u05D8\u05D9\u05DD", verb: "\u05DC\u05DB\u05DC\u05D5\u05DC" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "number";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "array";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u05E7\u05DC\u05D8",
          email: "\u05DB\u05EA\u05D5\u05D1\u05EA \u05D0\u05D9\u05DE\u05D9\u05D9\u05DC",
          url: "\u05DB\u05EA\u05D5\u05D1\u05EA \u05E8\u05E9\u05EA",
          emoji: "\u05D0\u05D9\u05DE\u05D5\u05D2'\u05D9",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "\u05EA\u05D0\u05E8\u05D9\u05DA \u05D5\u05D6\u05DE\u05DF ISO",
          date: "\u05EA\u05D0\u05E8\u05D9\u05DA ISO",
          time: "\u05D6\u05DE\u05DF ISO",
          duration: "\u05DE\u05E9\u05DA \u05D6\u05DE\u05DF ISO",
          ipv4: "\u05DB\u05EA\u05D5\u05D1\u05EA IPv4",
          ipv6: "\u05DB\u05EA\u05D5\u05D1\u05EA IPv6",
          cidrv4: "\u05D8\u05D5\u05D5\u05D7 IPv4",
          cidrv6: "\u05D8\u05D5\u05D5\u05D7 IPv6",
          base64: "\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA \u05D1\u05D1\u05E1\u05D9\u05E1 64",
          base64url: "\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA \u05D1\u05D1\u05E1\u05D9\u05E1 64 \u05DC\u05DB\u05EA\u05D5\u05D1\u05D5\u05EA \u05E8\u05E9\u05EA",
          json_string: "\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA JSON",
          e164: "\u05DE\u05E1\u05E4\u05E8 E.164",
          jwt: "JWT",
          template_literal: "\u05E7\u05DC\u05D8"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u05E7\u05DC\u05D8 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF: \u05E6\u05E8\u05D9\u05DA ${issue2.expected}, \u05D4\u05EA\u05E7\u05D1\u05DC ${parsedType4(issue2.input)}`;
            // return `Invalid input: expected ${issue.expected}, received ${util.getParsedType(issue.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\u05E7\u05DC\u05D8 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF: \u05E6\u05E8\u05D9\u05DA ${stringifyPrimitive(issue2.values[0])}`;
              return `\u05E7\u05DC\u05D8 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF: \u05E6\u05E8\u05D9\u05DA \u05D0\u05D7\u05EA \u05DE\u05D4\u05D0\u05E4\u05E9\u05E8\u05D5\u05D9\u05D5\u05EA  ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\u05D2\u05D3\u05D5\u05DC \u05DE\u05D3\u05D9: ${issue2.origin ?? "value"} \u05E6\u05E8\u05D9\u05DA \u05DC\u05D4\u05D9\u05D5\u05EA ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elements"}`;
              return `\u05D2\u05D3\u05D5\u05DC \u05DE\u05D3\u05D9: ${issue2.origin ?? "value"} \u05E6\u05E8\u05D9\u05DA \u05DC\u05D4\u05D9\u05D5\u05EA ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u05E7\u05D8\u05DF \u05DE\u05D3\u05D9: ${issue2.origin} \u05E6\u05E8\u05D9\u05DA \u05DC\u05D4\u05D9\u05D5\u05EA ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `\u05E7\u05D8\u05DF \u05DE\u05D3\u05D9: ${issue2.origin} \u05E6\u05E8\u05D9\u05DA \u05DC\u05D4\u05D9\u05D5\u05EA ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05E0\u05D4: \u05D7\u05D9\u05D9\u05D1\u05EA \u05DC\u05D4\u05EA\u05D7\u05D9\u05DC \u05D1"${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05E0\u05D4: \u05D7\u05D9\u05D9\u05D1\u05EA \u05DC\u05D4\u05E1\u05EA\u05D9\u05D9\u05DD \u05D1 "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05E0\u05D4: \u05D7\u05D9\u05D9\u05D1\u05EA \u05DC\u05DB\u05DC\u05D5\u05DC "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05E0\u05D4: \u05D7\u05D9\u05D9\u05D1\u05EA \u05DC\u05D4\u05EA\u05D0\u05D9\u05DD \u05DC\u05EA\u05D1\u05E0\u05D9\u05EA ${_issue.pattern}`;
              return `${Nouns[_issue.format] ?? issue2.format} \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF`;
            }
            case "not_multiple_of":
              return `\u05DE\u05E1\u05E4\u05E8 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF: \u05D7\u05D9\u05D9\u05D1 \u05DC\u05D4\u05D9\u05D5\u05EA \u05DE\u05DB\u05E4\u05DC\u05D4 \u05E9\u05DC ${issue2.divisor}`;
            case "unrecognized_keys":
              return `\u05DE\u05E4\u05EA\u05D7${issue2.keys.length > 1 ? "\u05D5\u05EA" : ""} \u05DC\u05D0 \u05DE\u05D6\u05D5\u05D4${issue2.keys.length > 1 ? "\u05D9\u05DD" : "\u05D4"}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `\u05DE\u05E4\u05EA\u05D7 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF \u05D1${issue2.origin}`;
            case "invalid_union":
              return "\u05E7\u05DC\u05D8 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF";
            case "invalid_element":
              return `\u05E2\u05E8\u05DA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF \u05D1${issue2.origin}`;
            default:
              return `\u05E7\u05DC\u05D8 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/hu.js
  function hu_default() {
    return {
      localeError: error15()
    };
  }
  var error15;
  var init_hu = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/hu.js"() {
      init_util();
      error15 = () => {
        const Sizable = {
          string: { unit: "karakter", verb: "legyen" },
          file: { unit: "byte", verb: "legyen" },
          array: { unit: "elem", verb: "legyen" },
          set: { unit: "elem", verb: "legyen" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "sz\xE1m";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "t\xF6mb";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "bemenet",
          email: "email c\xEDm",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO id\u0151b\xE9lyeg",
          date: "ISO d\xE1tum",
          time: "ISO id\u0151",
          duration: "ISO id\u0151intervallum",
          ipv4: "IPv4 c\xEDm",
          ipv6: "IPv6 c\xEDm",
          cidrv4: "IPv4 tartom\xE1ny",
          cidrv6: "IPv6 tartom\xE1ny",
          base64: "base64-k\xF3dolt string",
          base64url: "base64url-k\xF3dolt string",
          json_string: "JSON string",
          e164: "E.164 sz\xE1m",
          jwt: "JWT",
          template_literal: "bemenet"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\xC9rv\xE9nytelen bemenet: a v\xE1rt \xE9rt\xE9k ${issue2.expected}, a kapott \xE9rt\xE9k ${parsedType4(issue2.input)}`;
            // return `Invalid input: expected ${issue.expected}, received ${util.getParsedType(issue.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\xC9rv\xE9nytelen bemenet: a v\xE1rt \xE9rt\xE9k ${stringifyPrimitive(issue2.values[0])}`;
              return `\xC9rv\xE9nytelen opci\xF3: valamelyik \xE9rt\xE9k v\xE1rt ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `T\xFAl nagy: ${issue2.origin ?? "\xE9rt\xE9k"} m\xE9rete t\xFAl nagy ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elem"}`;
              return `T\xFAl nagy: a bemeneti \xE9rt\xE9k ${issue2.origin ?? "\xE9rt\xE9k"} t\xFAl nagy: ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `T\xFAl kicsi: a bemeneti \xE9rt\xE9k ${issue2.origin} m\xE9rete t\xFAl kicsi ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `T\xFAl kicsi: a bemeneti \xE9rt\xE9k ${issue2.origin} t\xFAl kicsi ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `\xC9rv\xE9nytelen string: "${_issue.prefix}" \xE9rt\xE9kkel kell kezd\u0151dnie`;
              if (_issue.format === "ends_with")
                return `\xC9rv\xE9nytelen string: "${_issue.suffix}" \xE9rt\xE9kkel kell v\xE9gz\u0151dnie`;
              if (_issue.format === "includes")
                return `\xC9rv\xE9nytelen string: "${_issue.includes}" \xE9rt\xE9ket kell tartalmaznia`;
              if (_issue.format === "regex")
                return `\xC9rv\xE9nytelen string: ${_issue.pattern} mint\xE1nak kell megfelelnie`;
              return `\xC9rv\xE9nytelen ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `\xC9rv\xE9nytelen sz\xE1m: ${issue2.divisor} t\xF6bbsz\xF6r\xF6s\xE9nek kell lennie`;
            case "unrecognized_keys":
              return `Ismeretlen kulcs${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `\xC9rv\xE9nytelen kulcs ${issue2.origin}`;
            case "invalid_union":
              return "\xC9rv\xE9nytelen bemenet";
            case "invalid_element":
              return `\xC9rv\xE9nytelen \xE9rt\xE9k: ${issue2.origin}`;
            default:
              return `\xC9rv\xE9nytelen bemenet`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/id.js
  function id_default() {
    return {
      localeError: error16()
    };
  }
  var error16;
  var init_id = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/id.js"() {
      init_util();
      error16 = () => {
        const Sizable = {
          string: { unit: "karakter", verb: "memiliki" },
          file: { unit: "byte", verb: "memiliki" },
          array: { unit: "item", verb: "memiliki" },
          set: { unit: "item", verb: "memiliki" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "number";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "array";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "input",
          email: "alamat email",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "tanggal dan waktu format ISO",
          date: "tanggal format ISO",
          time: "jam format ISO",
          duration: "durasi format ISO",
          ipv4: "alamat IPv4",
          ipv6: "alamat IPv6",
          cidrv4: "rentang alamat IPv4",
          cidrv6: "rentang alamat IPv6",
          base64: "string dengan enkode base64",
          base64url: "string dengan enkode base64url",
          json_string: "string JSON",
          e164: "angka E.164",
          jwt: "JWT",
          template_literal: "input"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Input tidak valid: diharapkan ${issue2.expected}, diterima ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Input tidak valid: diharapkan ${stringifyPrimitive(issue2.values[0])}`;
              return `Pilihan tidak valid: diharapkan salah satu dari ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Terlalu besar: diharapkan ${issue2.origin ?? "value"} memiliki ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elemen"}`;
              return `Terlalu besar: diharapkan ${issue2.origin ?? "value"} menjadi ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Terlalu kecil: diharapkan ${issue2.origin} memiliki ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `Terlalu kecil: diharapkan ${issue2.origin} menjadi ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `String tidak valid: harus dimulai dengan "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `String tidak valid: harus berakhir dengan "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `String tidak valid: harus menyertakan "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `String tidak valid: harus sesuai pola ${_issue.pattern}`;
              return `${Nouns[_issue.format] ?? issue2.format} tidak valid`;
            }
            case "not_multiple_of":
              return `Angka tidak valid: harus kelipatan dari ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Kunci tidak dikenali ${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Kunci tidak valid di ${issue2.origin}`;
            case "invalid_union":
              return "Input tidak valid";
            case "invalid_element":
              return `Nilai tidak valid di ${issue2.origin}`;
            default:
              return `Input tidak valid`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/it.js
  function it_default() {
    return {
      localeError: error17()
    };
  }
  var error17;
  var init_it = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/it.js"() {
      init_util();
      error17 = () => {
        const Sizable = {
          string: { unit: "caratteri", verb: "avere" },
          file: { unit: "byte", verb: "avere" },
          array: { unit: "elementi", verb: "avere" },
          set: { unit: "elementi", verb: "avere" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "numero";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "vettore";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "input",
          email: "indirizzo email",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "data e ora ISO",
          date: "data ISO",
          time: "ora ISO",
          duration: "durata ISO",
          ipv4: "indirizzo IPv4",
          ipv6: "indirizzo IPv6",
          cidrv4: "intervallo IPv4",
          cidrv6: "intervallo IPv6",
          base64: "stringa codificata in base64",
          base64url: "URL codificata in base64",
          json_string: "stringa JSON",
          e164: "numero E.164",
          jwt: "JWT",
          template_literal: "input"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Input non valido: atteso ${issue2.expected}, ricevuto ${parsedType4(issue2.input)}`;
            // return `Input non valido: atteso ${issue.expected}, ricevuto ${util.getParsedType(issue.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Input non valido: atteso ${stringifyPrimitive(issue2.values[0])}`;
              return `Opzione non valida: atteso uno tra ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Troppo grande: ${issue2.origin ?? "valore"} deve avere ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementi"}`;
              return `Troppo grande: ${issue2.origin ?? "valore"} deve essere ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Troppo piccolo: ${issue2.origin} deve avere ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `Troppo piccolo: ${issue2.origin} deve essere ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `Stringa non valida: deve iniziare con "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `Stringa non valida: deve terminare con "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Stringa non valida: deve includere "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Stringa non valida: deve corrispondere al pattern ${_issue.pattern}`;
              return `Invalid ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `Numero non valido: deve essere un multiplo di ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Chiav${issue2.keys.length > 1 ? "i" : "e"} non riconosciut${issue2.keys.length > 1 ? "e" : "a"}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Chiave non valida in ${issue2.origin}`;
            case "invalid_union":
              return "Input non valido";
            case "invalid_element":
              return `Valore non valido in ${issue2.origin}`;
            default:
              return `Input non valido`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ja.js
  function ja_default() {
    return {
      localeError: error18()
    };
  }
  var error18;
  var init_ja = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ja.js"() {
      init_util();
      error18 = () => {
        const Sizable = {
          string: { unit: "\u6587\u5B57", verb: "\u3067\u3042\u308B" },
          file: { unit: "\u30D0\u30A4\u30C8", verb: "\u3067\u3042\u308B" },
          array: { unit: "\u8981\u7D20", verb: "\u3067\u3042\u308B" },
          set: { unit: "\u8981\u7D20", verb: "\u3067\u3042\u308B" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "\u6570\u5024";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "\u914D\u5217";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u5165\u529B\u5024",
          email: "\u30E1\u30FC\u30EB\u30A2\u30C9\u30EC\u30B9",
          url: "URL",
          emoji: "\u7D75\u6587\u5B57",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO\u65E5\u6642",
          date: "ISO\u65E5\u4ED8",
          time: "ISO\u6642\u523B",
          duration: "ISO\u671F\u9593",
          ipv4: "IPv4\u30A2\u30C9\u30EC\u30B9",
          ipv6: "IPv6\u30A2\u30C9\u30EC\u30B9",
          cidrv4: "IPv4\u7BC4\u56F2",
          cidrv6: "IPv6\u7BC4\u56F2",
          base64: "base64\u30A8\u30F3\u30B3\u30FC\u30C9\u6587\u5B57\u5217",
          base64url: "base64url\u30A8\u30F3\u30B3\u30FC\u30C9\u6587\u5B57\u5217",
          json_string: "JSON\u6587\u5B57\u5217",
          e164: "E.164\u756A\u53F7",
          jwt: "JWT",
          template_literal: "\u5165\u529B\u5024"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u7121\u52B9\u306A\u5165\u529B: ${issue2.expected}\u304C\u671F\u5F85\u3055\u308C\u307E\u3057\u305F\u304C\u3001${parsedType4(issue2.input)}\u304C\u5165\u529B\u3055\u308C\u307E\u3057\u305F`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\u7121\u52B9\u306A\u5165\u529B: ${stringifyPrimitive(issue2.values[0])}\u304C\u671F\u5F85\u3055\u308C\u307E\u3057\u305F`;
              return `\u7121\u52B9\u306A\u9078\u629E: ${joinValues(issue2.values, "\u3001")}\u306E\u3044\u305A\u308C\u304B\u3067\u3042\u308B\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
            case "too_big": {
              const adj = issue2.inclusive ? "\u4EE5\u4E0B\u3067\u3042\u308B" : "\u3088\u308A\u5C0F\u3055\u3044";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\u5927\u304D\u3059\u304E\u308B\u5024: ${issue2.origin ?? "\u5024"}\u306F${issue2.maximum.toString()}${sizing.unit ?? "\u8981\u7D20"}${adj}\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
              return `\u5927\u304D\u3059\u304E\u308B\u5024: ${issue2.origin ?? "\u5024"}\u306F${issue2.maximum.toString()}${adj}\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? "\u4EE5\u4E0A\u3067\u3042\u308B" : "\u3088\u308A\u5927\u304D\u3044";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\u5C0F\u3055\u3059\u304E\u308B\u5024: ${issue2.origin}\u306F${issue2.minimum.toString()}${sizing.unit}${adj}\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
              return `\u5C0F\u3055\u3059\u304E\u308B\u5024: ${issue2.origin}\u306F${issue2.minimum.toString()}${adj}\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `\u7121\u52B9\u306A\u6587\u5B57\u5217: "${_issue.prefix}"\u3067\u59CB\u307E\u308B\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
              if (_issue.format === "ends_with")
                return `\u7121\u52B9\u306A\u6587\u5B57\u5217: "${_issue.suffix}"\u3067\u7D42\u308F\u308B\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
              if (_issue.format === "includes")
                return `\u7121\u52B9\u306A\u6587\u5B57\u5217: "${_issue.includes}"\u3092\u542B\u3080\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
              if (_issue.format === "regex")
                return `\u7121\u52B9\u306A\u6587\u5B57\u5217: \u30D1\u30BF\u30FC\u30F3${_issue.pattern}\u306B\u4E00\u81F4\u3059\u308B\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
              return `\u7121\u52B9\u306A${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `\u7121\u52B9\u306A\u6570\u5024: ${issue2.divisor}\u306E\u500D\u6570\u3067\u3042\u308B\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
            case "unrecognized_keys":
              return `\u8A8D\u8B58\u3055\u308C\u3066\u3044\u306A\u3044\u30AD\u30FC${issue2.keys.length > 1 ? "\u7FA4" : ""}: ${joinValues(issue2.keys, "\u3001")}`;
            case "invalid_key":
              return `${issue2.origin}\u5185\u306E\u7121\u52B9\u306A\u30AD\u30FC`;
            case "invalid_union":
              return "\u7121\u52B9\u306A\u5165\u529B";
            case "invalid_element":
              return `${issue2.origin}\u5185\u306E\u7121\u52B9\u306A\u5024`;
            default:
              return `\u7121\u52B9\u306A\u5165\u529B`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/kh.js
  function kh_default() {
    return {
      localeError: error19()
    };
  }
  var error19;
  var init_kh = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/kh.js"() {
      init_util();
      error19 = () => {
        const Sizable = {
          string: { unit: "\u178F\u17BD\u17A2\u1780\u17D2\u179F\u179A", verb: "\u1782\u17BD\u179A\u1798\u17B6\u1793" },
          file: { unit: "\u1794\u17C3", verb: "\u1782\u17BD\u179A\u1798\u17B6\u1793" },
          array: { unit: "\u1792\u17B6\u178F\u17BB", verb: "\u1782\u17BD\u179A\u1798\u17B6\u1793" },
          set: { unit: "\u1792\u17B6\u178F\u17BB", verb: "\u1782\u17BD\u179A\u1798\u17B6\u1793" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "\u1798\u17B7\u1793\u1798\u17C2\u1793\u1787\u17B6\u179B\u17C1\u1781 (NaN)" : "\u179B\u17C1\u1781";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "\u17A2\u17B6\u179A\u17C1 (Array)";
              }
              if (data === null) {
                return "\u1782\u17D2\u1798\u17B6\u1793\u178F\u1798\u17D2\u179B\u17C3 (null)";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1794\u1789\u17D2\u1785\u17BC\u179B",
          email: "\u17A2\u17B6\u179F\u1799\u178A\u17D2\u178B\u17B6\u1793\u17A2\u17CA\u17B8\u1798\u17C2\u179B",
          url: "URL",
          emoji: "\u179F\u1789\u17D2\u1789\u17B6\u17A2\u17B6\u179A\u1798\u17D2\u1798\u178E\u17CD",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "\u1780\u17B6\u179B\u1794\u179A\u17B7\u1785\u17D2\u1786\u17C1\u1791 \u1793\u17B7\u1784\u1798\u17C9\u17C4\u1784 ISO",
          date: "\u1780\u17B6\u179B\u1794\u179A\u17B7\u1785\u17D2\u1786\u17C1\u1791 ISO",
          time: "\u1798\u17C9\u17C4\u1784 ISO",
          duration: "\u179A\u1799\u17C8\u1796\u17C1\u179B ISO",
          ipv4: "\u17A2\u17B6\u179F\u1799\u178A\u17D2\u178B\u17B6\u1793 IPv4",
          ipv6: "\u17A2\u17B6\u179F\u1799\u178A\u17D2\u178B\u17B6\u1793 IPv6",
          cidrv4: "\u178A\u17C2\u1793\u17A2\u17B6\u179F\u1799\u178A\u17D2\u178B\u17B6\u1793 IPv4",
          cidrv6: "\u178A\u17C2\u1793\u17A2\u17B6\u179F\u1799\u178A\u17D2\u178B\u17B6\u1793 IPv6",
          base64: "\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A\u17A2\u17CA\u17B7\u1780\u17BC\u178A base64",
          base64url: "\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A\u17A2\u17CA\u17B7\u1780\u17BC\u178A base64url",
          json_string: "\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A JSON",
          e164: "\u179B\u17C1\u1781 E.164",
          jwt: "JWT",
          template_literal: "\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1794\u1789\u17D2\u1785\u17BC\u179B"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1794\u1789\u17D2\u1785\u17BC\u179B\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1780\u17B6\u179A ${issue2.expected} \u1794\u17C9\u17BB\u1793\u17D2\u178F\u17C2\u1791\u1791\u17BD\u179B\u1794\u17B6\u1793 ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1794\u1789\u17D2\u1785\u17BC\u179B\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1780\u17B6\u179A ${stringifyPrimitive(issue2.values[0])}`;
              return `\u1787\u1798\u17D2\u179A\u17BE\u179F\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1787\u17B6\u1798\u17BD\u1799\u1780\u17D2\u1793\u17BB\u1784\u1785\u17C6\u178E\u17C4\u1798 ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\u1792\u17C6\u1796\u17C1\u1780\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1780\u17B6\u179A ${issue2.origin ?? "\u178F\u1798\u17D2\u179B\u17C3"} ${adj} ${issue2.maximum.toString()} ${sizing.unit ?? "\u1792\u17B6\u178F\u17BB"}`;
              return `\u1792\u17C6\u1796\u17C1\u1780\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1780\u17B6\u179A ${issue2.origin ?? "\u178F\u1798\u17D2\u179B\u17C3"} ${adj} ${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u178F\u17BC\u1785\u1796\u17C1\u1780\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1780\u17B6\u179A ${issue2.origin} ${adj} ${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `\u178F\u17BC\u1785\u1796\u17C1\u1780\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1780\u17B6\u179A ${issue2.origin} ${adj} ${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1785\u17B6\u1794\u17CB\u1795\u17D2\u178F\u17BE\u1798\u178A\u17C4\u1799 "${_issue.prefix}"`;
              }
              if (_issue.format === "ends_with")
                return `\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1794\u1789\u17D2\u1785\u1794\u17CB\u178A\u17C4\u1799 "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1798\u17B6\u1793 "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u178F\u17C2\u1795\u17D2\u1782\u17BC\u1795\u17D2\u1782\u1784\u1793\u17B9\u1784\u1791\u1798\u17D2\u179A\u1784\u17CB\u178A\u17C2\u179B\u1794\u17B6\u1793\u1780\u17C6\u178E\u178F\u17CB ${_issue.pattern}`;
              return `\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `\u179B\u17C1\u1781\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u178F\u17C2\u1787\u17B6\u1796\u17A0\u17BB\u1782\u17BB\u178E\u1793\u17C3 ${issue2.divisor}`;
            case "unrecognized_keys":
              return `\u179A\u1780\u1783\u17BE\u1789\u179F\u17C4\u1798\u17B7\u1793\u179F\u17D2\u1782\u17B6\u179B\u17CB\u17D6 ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `\u179F\u17C4\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u1793\u17C5\u1780\u17D2\u1793\u17BB\u1784 ${issue2.origin}`;
            case "invalid_union":
              return `\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C`;
            case "invalid_element":
              return `\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u1793\u17C5\u1780\u17D2\u1793\u17BB\u1784 ${issue2.origin}`;
            default:
              return `\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ko.js
  function ko_default() {
    return {
      localeError: error20()
    };
  }
  var error20;
  var init_ko = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ko.js"() {
      init_util();
      error20 = () => {
        const Sizable = {
          string: { unit: "\uBB38\uC790", verb: "to have" },
          file: { unit: "\uBC14\uC774\uD2B8", verb: "to have" },
          array: { unit: "\uAC1C", verb: "to have" },
          set: { unit: "\uAC1C", verb: "to have" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "number";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "array";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\uC785\uB825",
          email: "\uC774\uBA54\uC77C \uC8FC\uC18C",
          url: "URL",
          emoji: "\uC774\uBAA8\uC9C0",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO \uB0A0\uC9DC\uC2DC\uAC04",
          date: "ISO \uB0A0\uC9DC",
          time: "ISO \uC2DC\uAC04",
          duration: "ISO \uAE30\uAC04",
          ipv4: "IPv4 \uC8FC\uC18C",
          ipv6: "IPv6 \uC8FC\uC18C",
          cidrv4: "IPv4 \uBC94\uC704",
          cidrv6: "IPv6 \uBC94\uC704",
          base64: "base64 \uC778\uCF54\uB529 \uBB38\uC790\uC5F4",
          base64url: "base64url \uC778\uCF54\uB529 \uBB38\uC790\uC5F4",
          json_string: "JSON \uBB38\uC790\uC5F4",
          e164: "E.164 \uBC88\uD638",
          jwt: "JWT",
          template_literal: "\uC785\uB825"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\uC798\uBABB\uB41C \uC785\uB825: \uC608\uC0C1 \uD0C0\uC785\uC740 ${issue2.expected}, \uBC1B\uC740 \uD0C0\uC785\uC740 ${parsedType4(issue2.input)}\uC785\uB2C8\uB2E4`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\uC798\uBABB\uB41C \uC785\uB825: \uAC12\uC740 ${stringifyPrimitive(issue2.values[0])} \uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4`;
              return `\uC798\uBABB\uB41C \uC635\uC158: ${joinValues(issue2.values, "\uB610\uB294 ")} \uC911 \uD558\uB098\uC5EC\uC57C \uD569\uB2C8\uB2E4`;
            case "too_big": {
              const adj = issue2.inclusive ? "\uC774\uD558" : "\uBBF8\uB9CC";
              const suffix = adj === "\uBBF8\uB9CC" ? "\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4" : "\uC5EC\uC57C \uD569\uB2C8\uB2E4";
              const sizing = getSizing(issue2.origin);
              const unit = sizing?.unit ?? "\uC694\uC18C";
              if (sizing)
                return `${issue2.origin ?? "\uAC12"}\uC774 \uB108\uBB34 \uD07D\uB2C8\uB2E4: ${issue2.maximum.toString()}${unit} ${adj}${suffix}`;
              return `${issue2.origin ?? "\uAC12"}\uC774 \uB108\uBB34 \uD07D\uB2C8\uB2E4: ${issue2.maximum.toString()} ${adj}${suffix}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? "\uC774\uC0C1" : "\uCD08\uACFC";
              const suffix = adj === "\uC774\uC0C1" ? "\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4" : "\uC5EC\uC57C \uD569\uB2C8\uB2E4";
              const sizing = getSizing(issue2.origin);
              const unit = sizing?.unit ?? "\uC694\uC18C";
              if (sizing) {
                return `${issue2.origin ?? "\uAC12"}\uC774 \uB108\uBB34 \uC791\uC2B5\uB2C8\uB2E4: ${issue2.minimum.toString()}${unit} ${adj}${suffix}`;
              }
              return `${issue2.origin ?? "\uAC12"}\uC774 \uB108\uBB34 \uC791\uC2B5\uB2C8\uB2E4: ${issue2.minimum.toString()} ${adj}${suffix}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `\uC798\uBABB\uB41C \uBB38\uC790\uC5F4: "${_issue.prefix}"(\uC73C)\uB85C \uC2DC\uC791\uD574\uC57C \uD569\uB2C8\uB2E4`;
              }
              if (_issue.format === "ends_with")
                return `\uC798\uBABB\uB41C \uBB38\uC790\uC5F4: "${_issue.suffix}"(\uC73C)\uB85C \uB05D\uB098\uC57C \uD569\uB2C8\uB2E4`;
              if (_issue.format === "includes")
                return `\uC798\uBABB\uB41C \uBB38\uC790\uC5F4: "${_issue.includes}"\uC744(\uB97C) \uD3EC\uD568\uD574\uC57C \uD569\uB2C8\uB2E4`;
              if (_issue.format === "regex")
                return `\uC798\uBABB\uB41C \uBB38\uC790\uC5F4: \uC815\uADDC\uC2DD ${_issue.pattern} \uD328\uD134\uACFC \uC77C\uCE58\uD574\uC57C \uD569\uB2C8\uB2E4`;
              return `\uC798\uBABB\uB41C ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `\uC798\uBABB\uB41C \uC22B\uC790: ${issue2.divisor}\uC758 \uBC30\uC218\uC5EC\uC57C \uD569\uB2C8\uB2E4`;
            case "unrecognized_keys":
              return `\uC778\uC2DD\uD560 \uC218 \uC5C6\uB294 \uD0A4: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `\uC798\uBABB\uB41C \uD0A4: ${issue2.origin}`;
            case "invalid_union":
              return `\uC798\uBABB\uB41C \uC785\uB825`;
            case "invalid_element":
              return `\uC798\uBABB\uB41C \uAC12: ${issue2.origin}`;
            default:
              return `\uC798\uBABB\uB41C \uC785\uB825`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/mk.js
  function mk_default() {
    return {
      localeError: error21()
    };
  }
  var error21;
  var init_mk = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/mk.js"() {
      init_util();
      error21 = () => {
        const Sizable = {
          string: { unit: "\u0437\u043D\u0430\u0446\u0438", verb: "\u0434\u0430 \u0438\u043C\u0430\u0430\u0442" },
          file: { unit: "\u0431\u0430\u0458\u0442\u0438", verb: "\u0434\u0430 \u0438\u043C\u0430\u0430\u0442" },
          array: { unit: "\u0441\u0442\u0430\u0432\u043A\u0438", verb: "\u0434\u0430 \u0438\u043C\u0430\u0430\u0442" },
          set: { unit: "\u0441\u0442\u0430\u0432\u043A\u0438", verb: "\u0434\u0430 \u0438\u043C\u0430\u0430\u0442" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "\u0431\u0440\u043E\u0458";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "\u043D\u0438\u0437\u0430";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u0432\u043D\u0435\u0441",
          email: "\u0430\u0434\u0440\u0435\u0441\u0430 \u043D\u0430 \u0435-\u043F\u043E\u0448\u0442\u0430",
          url: "URL",
          emoji: "\u0435\u043C\u043E\u045F\u0438",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO \u0434\u0430\u0442\u0443\u043C \u0438 \u0432\u0440\u0435\u043C\u0435",
          date: "ISO \u0434\u0430\u0442\u0443\u043C",
          time: "ISO \u0432\u0440\u0435\u043C\u0435",
          duration: "ISO \u0432\u0440\u0435\u043C\u0435\u0442\u0440\u0430\u0435\u045A\u0435",
          ipv4: "IPv4 \u0430\u0434\u0440\u0435\u0441\u0430",
          ipv6: "IPv6 \u0430\u0434\u0440\u0435\u0441\u0430",
          cidrv4: "IPv4 \u043E\u043F\u0441\u0435\u0433",
          cidrv6: "IPv6 \u043E\u043F\u0441\u0435\u0433",
          base64: "base64-\u0435\u043D\u043A\u043E\u0434\u0438\u0440\u0430\u043D\u0430 \u043D\u0438\u0437\u0430",
          base64url: "base64url-\u0435\u043D\u043A\u043E\u0434\u0438\u0440\u0430\u043D\u0430 \u043D\u0438\u0437\u0430",
          json_string: "JSON \u043D\u0438\u0437\u0430",
          e164: "E.164 \u0431\u0440\u043E\u0458",
          jwt: "JWT",
          template_literal: "\u0432\u043D\u0435\u0441"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u0413\u0440\u0435\u0448\u0435\u043D \u0432\u043D\u0435\u0441: \u0441\u0435 \u043E\u0447\u0435\u043A\u0443\u0432\u0430 ${issue2.expected}, \u043F\u0440\u0438\u043C\u0435\u043D\u043E ${parsedType4(issue2.input)}`;
            // return `Invalid input: expected ${issue.expected}, received ${util.getParsedType(issue.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Invalid input: expected ${stringifyPrimitive(issue2.values[0])}`;
              return `\u0413\u0440\u0435\u0448\u0430\u043D\u0430 \u043E\u043F\u0446\u0438\u0458\u0430: \u0441\u0435 \u043E\u0447\u0435\u043A\u0443\u0432\u0430 \u0435\u0434\u043D\u0430 ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\u041F\u0440\u0435\u043C\u043D\u043E\u0433\u0443 \u0433\u043E\u043B\u0435\u043C: \u0441\u0435 \u043E\u0447\u0435\u043A\u0443\u0432\u0430 ${issue2.origin ?? "\u0432\u0440\u0435\u0434\u043D\u043E\u0441\u0442\u0430"} \u0434\u0430 \u0438\u043C\u0430 ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u0435\u043B\u0435\u043C\u0435\u043D\u0442\u0438"}`;
              return `\u041F\u0440\u0435\u043C\u043D\u043E\u0433\u0443 \u0433\u043E\u043B\u0435\u043C: \u0441\u0435 \u043E\u0447\u0435\u043A\u0443\u0432\u0430 ${issue2.origin ?? "\u0432\u0440\u0435\u0434\u043D\u043E\u0441\u0442\u0430"} \u0434\u0430 \u0431\u0438\u0434\u0435 ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u041F\u0440\u0435\u043C\u043D\u043E\u0433\u0443 \u043C\u0430\u043B: \u0441\u0435 \u043E\u0447\u0435\u043A\u0443\u0432\u0430 ${issue2.origin} \u0434\u0430 \u0438\u043C\u0430 ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `\u041F\u0440\u0435\u043C\u043D\u043E\u0433\u0443 \u043C\u0430\u043B: \u0441\u0435 \u043E\u0447\u0435\u043A\u0443\u0432\u0430 ${issue2.origin} \u0434\u0430 \u0431\u0438\u0434\u0435 ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `\u041D\u0435\u0432\u0430\u0436\u0435\u0447\u043A\u0430 \u043D\u0438\u0437\u0430: \u043C\u043E\u0440\u0430 \u0434\u0430 \u0437\u0430\u043F\u043E\u0447\u043D\u0443\u0432\u0430 \u0441\u043E "${_issue.prefix}"`;
              }
              if (_issue.format === "ends_with")
                return `\u041D\u0435\u0432\u0430\u0436\u0435\u0447\u043A\u0430 \u043D\u0438\u0437\u0430: \u043C\u043E\u0440\u0430 \u0434\u0430 \u0437\u0430\u0432\u0440\u0448\u0443\u0432\u0430 \u0441\u043E "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `\u041D\u0435\u0432\u0430\u0436\u0435\u0447\u043A\u0430 \u043D\u0438\u0437\u0430: \u043C\u043E\u0440\u0430 \u0434\u0430 \u0432\u043A\u043B\u0443\u0447\u0443\u0432\u0430 "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `\u041D\u0435\u0432\u0430\u0436\u0435\u0447\u043A\u0430 \u043D\u0438\u0437\u0430: \u043C\u043E\u0440\u0430 \u0434\u0430 \u043E\u0434\u0433\u043E\u0430\u0440\u0430 \u043D\u0430 \u043F\u0430\u0442\u0435\u0440\u043D\u043E\u0442 ${_issue.pattern}`;
              return `Invalid ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `\u0413\u0440\u0435\u0448\u0435\u043D \u0431\u0440\u043E\u0458: \u043C\u043E\u0440\u0430 \u0434\u0430 \u0431\u0438\u0434\u0435 \u0434\u0435\u043B\u0438\u0432 \u0441\u043E ${issue2.divisor}`;
            case "unrecognized_keys":
              return `${issue2.keys.length > 1 ? "\u041D\u0435\u043F\u0440\u0435\u043F\u043E\u0437\u043D\u0430\u0435\u043D\u0438 \u043A\u043B\u0443\u0447\u0435\u0432\u0438" : "\u041D\u0435\u043F\u0440\u0435\u043F\u043E\u0437\u043D\u0430\u0435\u043D \u043A\u043B\u0443\u0447"}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `\u0413\u0440\u0435\u0448\u0435\u043D \u043A\u043B\u0443\u0447 \u0432\u043E ${issue2.origin}`;
            case "invalid_union":
              return "\u0413\u0440\u0435\u0448\u0435\u043D \u0432\u043D\u0435\u0441";
            case "invalid_element":
              return `\u0413\u0440\u0435\u0448\u043D\u0430 \u0432\u0440\u0435\u0434\u043D\u043E\u0441\u0442 \u0432\u043E ${issue2.origin}`;
            default:
              return `\u0413\u0440\u0435\u0448\u0435\u043D \u0432\u043D\u0435\u0441`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ms.js
  function ms_default() {
    return {
      localeError: error22()
    };
  }
  var error22;
  var init_ms = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ms.js"() {
      init_util();
      error22 = () => {
        const Sizable = {
          string: { unit: "aksara", verb: "mempunyai" },
          file: { unit: "bait", verb: "mempunyai" },
          array: { unit: "elemen", verb: "mempunyai" },
          set: { unit: "elemen", verb: "mempunyai" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "nombor";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "array";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "input",
          email: "alamat e-mel",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "tarikh masa ISO",
          date: "tarikh ISO",
          time: "masa ISO",
          duration: "tempoh ISO",
          ipv4: "alamat IPv4",
          ipv6: "alamat IPv6",
          cidrv4: "julat IPv4",
          cidrv6: "julat IPv6",
          base64: "string dikodkan base64",
          base64url: "string dikodkan base64url",
          json_string: "string JSON",
          e164: "nombor E.164",
          jwt: "JWT",
          template_literal: "input"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Input tidak sah: dijangka ${issue2.expected}, diterima ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Input tidak sah: dijangka ${stringifyPrimitive(issue2.values[0])}`;
              return `Pilihan tidak sah: dijangka salah satu daripada ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Terlalu besar: dijangka ${issue2.origin ?? "nilai"} ${sizing.verb} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elemen"}`;
              return `Terlalu besar: dijangka ${issue2.origin ?? "nilai"} adalah ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Terlalu kecil: dijangka ${issue2.origin} ${sizing.verb} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `Terlalu kecil: dijangka ${issue2.origin} adalah ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `String tidak sah: mesti bermula dengan "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `String tidak sah: mesti berakhir dengan "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `String tidak sah: mesti mengandungi "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `String tidak sah: mesti sepadan dengan corak ${_issue.pattern}`;
              return `${Nouns[_issue.format] ?? issue2.format} tidak sah`;
            }
            case "not_multiple_of":
              return `Nombor tidak sah: perlu gandaan ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Kunci tidak dikenali: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Kunci tidak sah dalam ${issue2.origin}`;
            case "invalid_union":
              return "Input tidak sah";
            case "invalid_element":
              return `Nilai tidak sah dalam ${issue2.origin}`;
            default:
              return `Input tidak sah`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/nl.js
  function nl_default() {
    return {
      localeError: error23()
    };
  }
  var error23;
  var init_nl = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/nl.js"() {
      init_util();
      error23 = () => {
        const Sizable = {
          string: { unit: "tekens" },
          file: { unit: "bytes" },
          array: { unit: "elementen" },
          set: { unit: "elementen" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "getal";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "array";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "invoer",
          email: "emailadres",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO datum en tijd",
          date: "ISO datum",
          time: "ISO tijd",
          duration: "ISO duur",
          ipv4: "IPv4-adres",
          ipv6: "IPv6-adres",
          cidrv4: "IPv4-bereik",
          cidrv6: "IPv6-bereik",
          base64: "base64-gecodeerde tekst",
          base64url: "base64 URL-gecodeerde tekst",
          json_string: "JSON string",
          e164: "E.164-nummer",
          jwt: "JWT",
          template_literal: "invoer"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Ongeldige invoer: verwacht ${issue2.expected}, ontving ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Ongeldige invoer: verwacht ${stringifyPrimitive(issue2.values[0])}`;
              return `Ongeldige optie: verwacht \xE9\xE9n van ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Te lang: verwacht dat ${issue2.origin ?? "waarde"} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementen"} bevat`;
              return `Te lang: verwacht dat ${issue2.origin ?? "waarde"} ${adj}${issue2.maximum.toString()} is`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Te kort: verwacht dat ${issue2.origin} ${adj}${issue2.minimum.toString()} ${sizing.unit} bevat`;
              }
              return `Te kort: verwacht dat ${issue2.origin} ${adj}${issue2.minimum.toString()} is`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `Ongeldige tekst: moet met "${_issue.prefix}" beginnen`;
              }
              if (_issue.format === "ends_with")
                return `Ongeldige tekst: moet op "${_issue.suffix}" eindigen`;
              if (_issue.format === "includes")
                return `Ongeldige tekst: moet "${_issue.includes}" bevatten`;
              if (_issue.format === "regex")
                return `Ongeldige tekst: moet overeenkomen met patroon ${_issue.pattern}`;
              return `Ongeldig: ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `Ongeldig getal: moet een veelvoud van ${issue2.divisor} zijn`;
            case "unrecognized_keys":
              return `Onbekende key${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Ongeldige key in ${issue2.origin}`;
            case "invalid_union":
              return "Ongeldige invoer";
            case "invalid_element":
              return `Ongeldige waarde in ${issue2.origin}`;
            default:
              return `Ongeldige invoer`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/no.js
  function no_default() {
    return {
      localeError: error24()
    };
  }
  var error24;
  var init_no = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/no.js"() {
      init_util();
      error24 = () => {
        const Sizable = {
          string: { unit: "tegn", verb: "\xE5 ha" },
          file: { unit: "bytes", verb: "\xE5 ha" },
          array: { unit: "elementer", verb: "\xE5 inneholde" },
          set: { unit: "elementer", verb: "\xE5 inneholde" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "tall";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "liste";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "input",
          email: "e-postadresse",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO dato- og klokkeslett",
          date: "ISO-dato",
          time: "ISO-klokkeslett",
          duration: "ISO-varighet",
          ipv4: "IPv4-omr\xE5de",
          ipv6: "IPv6-omr\xE5de",
          cidrv4: "IPv4-spekter",
          cidrv6: "IPv6-spekter",
          base64: "base64-enkodet streng",
          base64url: "base64url-enkodet streng",
          json_string: "JSON-streng",
          e164: "E.164-nummer",
          jwt: "JWT",
          template_literal: "input"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Ugyldig input: forventet ${issue2.expected}, fikk ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Ugyldig verdi: forventet ${stringifyPrimitive(issue2.values[0])}`;
              return `Ugyldig valg: forventet en av ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `For stor(t): forventet ${issue2.origin ?? "value"} til \xE5 ha ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementer"}`;
              return `For stor(t): forventet ${issue2.origin ?? "value"} til \xE5 ha ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `For lite(n): forventet ${issue2.origin} til \xE5 ha ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `For lite(n): forventet ${issue2.origin} til \xE5 ha ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `Ugyldig streng: m\xE5 starte med "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `Ugyldig streng: m\xE5 ende med "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Ugyldig streng: m\xE5 inneholde "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Ugyldig streng: m\xE5 matche m\xF8nsteret ${_issue.pattern}`;
              return `Ugyldig ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `Ugyldig tall: m\xE5 v\xE6re et multiplum av ${issue2.divisor}`;
            case "unrecognized_keys":
              return `${issue2.keys.length > 1 ? "Ukjente n\xF8kler" : "Ukjent n\xF8kkel"}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Ugyldig n\xF8kkel i ${issue2.origin}`;
            case "invalid_union":
              return "Ugyldig input";
            case "invalid_element":
              return `Ugyldig verdi i ${issue2.origin}`;
            default:
              return `Ugyldig input`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ota.js
  function ota_default() {
    return {
      localeError: error25()
    };
  }
  var error25;
  var init_ota = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ota.js"() {
      init_util();
      error25 = () => {
        const Sizable = {
          string: { unit: "harf", verb: "olmal\u0131d\u0131r" },
          file: { unit: "bayt", verb: "olmal\u0131d\u0131r" },
          array: { unit: "unsur", verb: "olmal\u0131d\u0131r" },
          set: { unit: "unsur", verb: "olmal\u0131d\u0131r" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "numara";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "saf";
              }
              if (data === null) {
                return "gayb";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "giren",
          email: "epostag\xE2h",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO heng\xE2m\u0131",
          date: "ISO tarihi",
          time: "ISO zaman\u0131",
          duration: "ISO m\xFCddeti",
          ipv4: "IPv4 ni\u015F\xE2n\u0131",
          ipv6: "IPv6 ni\u015F\xE2n\u0131",
          cidrv4: "IPv4 menzili",
          cidrv6: "IPv6 menzili",
          base64: "base64-\u015Fifreli metin",
          base64url: "base64url-\u015Fifreli metin",
          json_string: "JSON metin",
          e164: "E.164 say\u0131s\u0131",
          jwt: "JWT",
          template_literal: "giren"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `F\xE2sit giren: umulan ${issue2.expected}, al\u0131nan ${parsedType4(issue2.input)}`;
            // return `Fâsit giren: umulan ${issue.expected}, alınan ${util.getParsedType(issue.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `F\xE2sit giren: umulan ${stringifyPrimitive(issue2.values[0])}`;
              return `F\xE2sit tercih: m\xFBteberler ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Fazla b\xFCy\xFCk: ${issue2.origin ?? "value"}, ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elements"} sahip olmal\u0131yd\u0131.`;
              return `Fazla b\xFCy\xFCk: ${issue2.origin ?? "value"}, ${adj}${issue2.maximum.toString()} olmal\u0131yd\u0131.`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Fazla k\xFC\xE7\xFCk: ${issue2.origin}, ${adj}${issue2.minimum.toString()} ${sizing.unit} sahip olmal\u0131yd\u0131.`;
              }
              return `Fazla k\xFC\xE7\xFCk: ${issue2.origin}, ${adj}${issue2.minimum.toString()} olmal\u0131yd\u0131.`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `F\xE2sit metin: "${_issue.prefix}" ile ba\u015Flamal\u0131.`;
              if (_issue.format === "ends_with")
                return `F\xE2sit metin: "${_issue.suffix}" ile bitmeli.`;
              if (_issue.format === "includes")
                return `F\xE2sit metin: "${_issue.includes}" ihtiv\xE2 etmeli.`;
              if (_issue.format === "regex")
                return `F\xE2sit metin: ${_issue.pattern} nak\u015F\u0131na uymal\u0131.`;
              return `F\xE2sit ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `F\xE2sit say\u0131: ${issue2.divisor} kat\u0131 olmal\u0131yd\u0131.`;
            case "unrecognized_keys":
              return `Tan\u0131nmayan anahtar ${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `${issue2.origin} i\xE7in tan\u0131nmayan anahtar var.`;
            case "invalid_union":
              return "Giren tan\u0131namad\u0131.";
            case "invalid_element":
              return `${issue2.origin} i\xE7in tan\u0131nmayan k\u0131ymet var.`;
            default:
              return `K\u0131ymet tan\u0131namad\u0131.`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ps.js
  function ps_default() {
    return {
      localeError: error26()
    };
  }
  var error26;
  var init_ps = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ps.js"() {
      init_util();
      error26 = () => {
        const Sizable = {
          string: { unit: "\u062A\u0648\u06A9\u064A", verb: "\u0648\u0644\u0631\u064A" },
          file: { unit: "\u0628\u0627\u06CC\u067C\u0633", verb: "\u0648\u0644\u0631\u064A" },
          array: { unit: "\u062A\u0648\u06A9\u064A", verb: "\u0648\u0644\u0631\u064A" },
          set: { unit: "\u062A\u0648\u06A9\u064A", verb: "\u0648\u0644\u0631\u064A" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "\u0639\u062F\u062F";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "\u0627\u0631\u06D0";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u0648\u0631\u0648\u062F\u064A",
          email: "\u0628\u0631\u06CC\u069A\u0646\u0627\u0644\u06CC\u06A9",
          url: "\u06CC\u0648 \u0622\u0631 \u0627\u0644",
          emoji: "\u0627\u06CC\u0645\u0648\u062C\u064A",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "\u0646\u06CC\u067C\u0647 \u0627\u0648 \u0648\u062E\u062A",
          date: "\u0646\u06D0\u067C\u0647",
          time: "\u0648\u062E\u062A",
          duration: "\u0645\u0648\u062F\u0647",
          ipv4: "\u062F IPv4 \u067E\u062A\u0647",
          ipv6: "\u062F IPv6 \u067E\u062A\u0647",
          cidrv4: "\u062F IPv4 \u0633\u0627\u062D\u0647",
          cidrv6: "\u062F IPv6 \u0633\u0627\u062D\u0647",
          base64: "base64-encoded \u0645\u062A\u0646",
          base64url: "base64url-encoded \u0645\u062A\u0646",
          json_string: "JSON \u0645\u062A\u0646",
          e164: "\u062F E.164 \u0634\u0645\u06D0\u0631\u0647",
          jwt: "JWT",
          template_literal: "\u0648\u0631\u0648\u062F\u064A"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u0646\u0627\u0633\u0645 \u0648\u0631\u0648\u062F\u064A: \u0628\u0627\u06CC\u062F ${issue2.expected} \u0648\u0627\u06CC, \u0645\u06AB\u0631 ${parsedType4(issue2.input)} \u062A\u0631\u0644\u0627\u0633\u0647 \u0634\u0648`;
            case "invalid_value":
              if (issue2.values.length === 1) {
                return `\u0646\u0627\u0633\u0645 \u0648\u0631\u0648\u062F\u064A: \u0628\u0627\u06CC\u062F ${stringifyPrimitive(issue2.values[0])} \u0648\u0627\u06CC`;
              }
              return `\u0646\u0627\u0633\u0645 \u0627\u0646\u062A\u062E\u0627\u0628: \u0628\u0627\u06CC\u062F \u06CC\u0648 \u0644\u0647 ${joinValues(issue2.values, "|")} \u0685\u062E\u0647 \u0648\u0627\u06CC`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u0689\u06CC\u0631 \u0644\u0648\u06CC: ${issue2.origin ?? "\u0627\u0631\u0632\u069A\u062A"} \u0628\u0627\u06CC\u062F ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u0639\u0646\u0635\u0631\u0648\u0646\u0647"} \u0648\u0644\u0631\u064A`;
              }
              return `\u0689\u06CC\u0631 \u0644\u0648\u06CC: ${issue2.origin ?? "\u0627\u0631\u0632\u069A\u062A"} \u0628\u0627\u06CC\u062F ${adj}${issue2.maximum.toString()} \u0648\u064A`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u0689\u06CC\u0631 \u06A9\u0648\u0686\u0646\u06CC: ${issue2.origin} \u0628\u0627\u06CC\u062F ${adj}${issue2.minimum.toString()} ${sizing.unit} \u0648\u0644\u0631\u064A`;
              }
              return `\u0689\u06CC\u0631 \u06A9\u0648\u0686\u0646\u06CC: ${issue2.origin} \u0628\u0627\u06CC\u062F ${adj}${issue2.minimum.toString()} \u0648\u064A`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `\u0646\u0627\u0633\u0645 \u0645\u062A\u0646: \u0628\u0627\u06CC\u062F \u062F "${_issue.prefix}" \u0633\u0631\u0647 \u067E\u06CC\u0644 \u0634\u064A`;
              }
              if (_issue.format === "ends_with") {
                return `\u0646\u0627\u0633\u0645 \u0645\u062A\u0646: \u0628\u0627\u06CC\u062F \u062F "${_issue.suffix}" \u0633\u0631\u0647 \u067E\u0627\u06CC \u062A\u0647 \u0648\u0631\u0633\u064A\u0696\u064A`;
              }
              if (_issue.format === "includes") {
                return `\u0646\u0627\u0633\u0645 \u0645\u062A\u0646: \u0628\u0627\u06CC\u062F "${_issue.includes}" \u0648\u0644\u0631\u064A`;
              }
              if (_issue.format === "regex") {
                return `\u0646\u0627\u0633\u0645 \u0645\u062A\u0646: \u0628\u0627\u06CC\u062F \u062F ${_issue.pattern} \u0633\u0631\u0647 \u0645\u0637\u0627\u0628\u0642\u062A \u0648\u0644\u0631\u064A`;
              }
              return `${Nouns[_issue.format] ?? issue2.format} \u0646\u0627\u0633\u0645 \u062F\u06CC`;
            }
            case "not_multiple_of":
              return `\u0646\u0627\u0633\u0645 \u0639\u062F\u062F: \u0628\u0627\u06CC\u062F \u062F ${issue2.divisor} \u0645\u0636\u0631\u0628 \u0648\u064A`;
            case "unrecognized_keys":
              return `\u0646\u0627\u0633\u0645 ${issue2.keys.length > 1 ? "\u06A9\u0644\u06CC\u0689\u0648\u0646\u0647" : "\u06A9\u0644\u06CC\u0689"}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `\u0646\u0627\u0633\u0645 \u06A9\u0644\u06CC\u0689 \u067E\u0647 ${issue2.origin} \u06A9\u06D0`;
            case "invalid_union":
              return `\u0646\u0627\u0633\u0645\u0647 \u0648\u0631\u0648\u062F\u064A`;
            case "invalid_element":
              return `\u0646\u0627\u0633\u0645 \u0639\u0646\u0635\u0631 \u067E\u0647 ${issue2.origin} \u06A9\u06D0`;
            default:
              return `\u0646\u0627\u0633\u0645\u0647 \u0648\u0631\u0648\u062F\u064A`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/pl.js
  function pl_default() {
    return {
      localeError: error27()
    };
  }
  var error27;
  var init_pl = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/pl.js"() {
      init_util();
      error27 = () => {
        const Sizable = {
          string: { unit: "znak\xF3w", verb: "mie\u0107" },
          file: { unit: "bajt\xF3w", verb: "mie\u0107" },
          array: { unit: "element\xF3w", verb: "mie\u0107" },
          set: { unit: "element\xF3w", verb: "mie\u0107" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "liczba";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "tablica";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "wyra\u017Cenie",
          email: "adres email",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "data i godzina w formacie ISO",
          date: "data w formacie ISO",
          time: "godzina w formacie ISO",
          duration: "czas trwania ISO",
          ipv4: "adres IPv4",
          ipv6: "adres IPv6",
          cidrv4: "zakres IPv4",
          cidrv6: "zakres IPv6",
          base64: "ci\u0105g znak\xF3w zakodowany w formacie base64",
          base64url: "ci\u0105g znak\xF3w zakodowany w formacie base64url",
          json_string: "ci\u0105g znak\xF3w w formacie JSON",
          e164: "liczba E.164",
          jwt: "JWT",
          template_literal: "wej\u015Bcie"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Nieprawid\u0142owe dane wej\u015Bciowe: oczekiwano ${issue2.expected}, otrzymano ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Nieprawid\u0142owe dane wej\u015Bciowe: oczekiwano ${stringifyPrimitive(issue2.values[0])}`;
              return `Nieprawid\u0142owa opcja: oczekiwano jednej z warto\u015Bci ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Za du\u017Ca warto\u015B\u0107: oczekiwano, \u017Ce ${issue2.origin ?? "warto\u015B\u0107"} b\u0119dzie mie\u0107 ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "element\xF3w"}`;
              }
              return `Zbyt du\u017C(y/a/e): oczekiwano, \u017Ce ${issue2.origin ?? "warto\u015B\u0107"} b\u0119dzie wynosi\u0107 ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Za ma\u0142a warto\u015B\u0107: oczekiwano, \u017Ce ${issue2.origin ?? "warto\u015B\u0107"} b\u0119dzie mie\u0107 ${adj}${issue2.minimum.toString()} ${sizing.unit ?? "element\xF3w"}`;
              }
              return `Zbyt ma\u0142(y/a/e): oczekiwano, \u017Ce ${issue2.origin ?? "warto\u015B\u0107"} b\u0119dzie wynosi\u0107 ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `Nieprawid\u0142owy ci\u0105g znak\xF3w: musi zaczyna\u0107 si\u0119 od "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `Nieprawid\u0142owy ci\u0105g znak\xF3w: musi ko\u0144czy\u0107 si\u0119 na "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Nieprawid\u0142owy ci\u0105g znak\xF3w: musi zawiera\u0107 "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Nieprawid\u0142owy ci\u0105g znak\xF3w: musi odpowiada\u0107 wzorcowi ${_issue.pattern}`;
              return `Nieprawid\u0142ow(y/a/e) ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `Nieprawid\u0142owa liczba: musi by\u0107 wielokrotno\u015Bci\u0105 ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Nierozpoznane klucze${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Nieprawid\u0142owy klucz w ${issue2.origin}`;
            case "invalid_union":
              return "Nieprawid\u0142owe dane wej\u015Bciowe";
            case "invalid_element":
              return `Nieprawid\u0142owa warto\u015B\u0107 w ${issue2.origin}`;
            default:
              return `Nieprawid\u0142owe dane wej\u015Bciowe`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/pt.js
  function pt_default() {
    return {
      localeError: error28()
    };
  }
  var error28;
  var init_pt = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/pt.js"() {
      init_util();
      error28 = () => {
        const Sizable = {
          string: { unit: "caracteres", verb: "ter" },
          file: { unit: "bytes", verb: "ter" },
          array: { unit: "itens", verb: "ter" },
          set: { unit: "itens", verb: "ter" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "n\xFAmero";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "array";
              }
              if (data === null) {
                return "nulo";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "padr\xE3o",
          email: "endere\xE7o de e-mail",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "data e hora ISO",
          date: "data ISO",
          time: "hora ISO",
          duration: "dura\xE7\xE3o ISO",
          ipv4: "endere\xE7o IPv4",
          ipv6: "endere\xE7o IPv6",
          cidrv4: "faixa de IPv4",
          cidrv6: "faixa de IPv6",
          base64: "texto codificado em base64",
          base64url: "URL codificada em base64",
          json_string: "texto JSON",
          e164: "n\xFAmero E.164",
          jwt: "JWT",
          template_literal: "entrada"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Tipo inv\xE1lido: esperado ${issue2.expected}, recebido ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Entrada inv\xE1lida: esperado ${stringifyPrimitive(issue2.values[0])}`;
              return `Op\xE7\xE3o inv\xE1lida: esperada uma das ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Muito grande: esperado que ${issue2.origin ?? "valor"} tivesse ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementos"}`;
              return `Muito grande: esperado que ${issue2.origin ?? "valor"} fosse ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Muito pequeno: esperado que ${issue2.origin} tivesse ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `Muito pequeno: esperado que ${issue2.origin} fosse ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `Texto inv\xE1lido: deve come\xE7ar com "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `Texto inv\xE1lido: deve terminar com "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Texto inv\xE1lido: deve incluir "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Texto inv\xE1lido: deve corresponder ao padr\xE3o ${_issue.pattern}`;
              return `${Nouns[_issue.format] ?? issue2.format} inv\xE1lido`;
            }
            case "not_multiple_of":
              return `N\xFAmero inv\xE1lido: deve ser m\xFAltiplo de ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Chave${issue2.keys.length > 1 ? "s" : ""} desconhecida${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Chave inv\xE1lida em ${issue2.origin}`;
            case "invalid_union":
              return "Entrada inv\xE1lida";
            case "invalid_element":
              return `Valor inv\xE1lido em ${issue2.origin}`;
            default:
              return `Campo inv\xE1lido`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ru.js
  function getRussianPlural(count, one, few, many) {
    const absCount = Math.abs(count);
    const lastDigit = absCount % 10;
    const lastTwoDigits = absCount % 100;
    if (lastTwoDigits >= 11 && lastTwoDigits <= 19) {
      return many;
    }
    if (lastDigit === 1) {
      return one;
    }
    if (lastDigit >= 2 && lastDigit <= 4) {
      return few;
    }
    return many;
  }
  function ru_default() {
    return {
      localeError: error29()
    };
  }
  var error29;
  var init_ru = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ru.js"() {
      init_util();
      error29 = () => {
        const Sizable = {
          string: {
            unit: {
              one: "\u0441\u0438\u043C\u0432\u043E\u043B",
              few: "\u0441\u0438\u043C\u0432\u043E\u043B\u0430",
              many: "\u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432"
            },
            verb: "\u0438\u043C\u0435\u0442\u044C"
          },
          file: {
            unit: {
              one: "\u0431\u0430\u0439\u0442",
              few: "\u0431\u0430\u0439\u0442\u0430",
              many: "\u0431\u0430\u0439\u0442"
            },
            verb: "\u0438\u043C\u0435\u0442\u044C"
          },
          array: {
            unit: {
              one: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442",
              few: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u0430",
              many: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u043E\u0432"
            },
            verb: "\u0438\u043C\u0435\u0442\u044C"
          },
          set: {
            unit: {
              one: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442",
              few: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u0430",
              many: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u043E\u0432"
            },
            verb: "\u0438\u043C\u0435\u0442\u044C"
          }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "\u0447\u0438\u0441\u043B\u043E";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "\u043C\u0430\u0441\u0441\u0438\u0432";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u0432\u0432\u043E\u0434",
          email: "email \u0430\u0434\u0440\u0435\u0441",
          url: "URL",
          emoji: "\u044D\u043C\u043E\u0434\u0437\u0438",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO \u0434\u0430\u0442\u0430 \u0438 \u0432\u0440\u0435\u043C\u044F",
          date: "ISO \u0434\u0430\u0442\u0430",
          time: "ISO \u0432\u0440\u0435\u043C\u044F",
          duration: "ISO \u0434\u043B\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C",
          ipv4: "IPv4 \u0430\u0434\u0440\u0435\u0441",
          ipv6: "IPv6 \u0430\u0434\u0440\u0435\u0441",
          cidrv4: "IPv4 \u0434\u0438\u0430\u043F\u0430\u0437\u043E\u043D",
          cidrv6: "IPv6 \u0434\u0438\u0430\u043F\u0430\u0437\u043E\u043D",
          base64: "\u0441\u0442\u0440\u043E\u043A\u0430 \u0432 \u0444\u043E\u0440\u043C\u0430\u0442\u0435 base64",
          base64url: "\u0441\u0442\u0440\u043E\u043A\u0430 \u0432 \u0444\u043E\u0440\u043C\u0430\u0442\u0435 base64url",
          json_string: "JSON \u0441\u0442\u0440\u043E\u043A\u0430",
          e164: "\u043D\u043E\u043C\u0435\u0440 E.164",
          jwt: "JWT",
          template_literal: "\u0432\u0432\u043E\u0434"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0432\u0432\u043E\u0434: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C ${issue2.expected}, \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u043E ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0432\u0432\u043E\u0434: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C ${stringifyPrimitive(issue2.values[0])}`;
              return `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0432\u0430\u0440\u0438\u0430\u043D\u0442: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0434\u043D\u043E \u0438\u0437 ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                const maxValue = Number(issue2.maximum);
                const unit = getRussianPlural(maxValue, sizing.unit.one, sizing.unit.few, sizing.unit.many);
                return `\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C, \u0447\u0442\u043E ${issue2.origin ?? "\u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435"} \u0431\u0443\u0434\u0435\u0442 \u0438\u043C\u0435\u0442\u044C ${adj}${issue2.maximum.toString()} ${unit}`;
              }
              return `\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C, \u0447\u0442\u043E ${issue2.origin ?? "\u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435"} \u0431\u0443\u0434\u0435\u0442 ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                const minValue = Number(issue2.minimum);
                const unit = getRussianPlural(minValue, sizing.unit.one, sizing.unit.few, sizing.unit.many);
                return `\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u0430\u043B\u0435\u043D\u044C\u043A\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C, \u0447\u0442\u043E ${issue2.origin} \u0431\u0443\u0434\u0435\u0442 \u0438\u043C\u0435\u0442\u044C ${adj}${issue2.minimum.toString()} ${unit}`;
              }
              return `\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u0430\u043B\u0435\u043D\u044C\u043A\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C, \u0447\u0442\u043E ${issue2.origin} \u0431\u0443\u0434\u0435\u0442 ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `\u041D\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u0441\u0442\u0440\u043E\u043A\u0430: \u0434\u043E\u043B\u0436\u043D\u0430 \u043D\u0430\u0447\u0438\u043D\u0430\u0442\u044C\u0441\u044F \u0441 "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `\u041D\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u0441\u0442\u0440\u043E\u043A\u0430: \u0434\u043E\u043B\u0436\u043D\u0430 \u0437\u0430\u043A\u0430\u043D\u0447\u0438\u0432\u0430\u0442\u044C\u0441\u044F \u043D\u0430 "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `\u041D\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u0441\u0442\u0440\u043E\u043A\u0430: \u0434\u043E\u043B\u0436\u043D\u0430 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `\u041D\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u0441\u0442\u0440\u043E\u043A\u0430: \u0434\u043E\u043B\u0436\u043D\u0430 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u043E\u0432\u0430\u0442\u044C \u0448\u0430\u0431\u043B\u043E\u043D\u0443 ${_issue.pattern}`;
              return `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `\u041D\u0435\u0432\u0435\u0440\u043D\u043E\u0435 \u0447\u0438\u0441\u043B\u043E: \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043A\u0440\u0430\u0442\u043D\u044B\u043C ${issue2.divisor}`;
            case "unrecognized_keys":
              return `\u041D\u0435\u0440\u0430\u0441\u043F\u043E\u0437\u043D\u0430\u043D\u043D${issue2.keys.length > 1 ? "\u044B\u0435" : "\u044B\u0439"} \u043A\u043B\u044E\u0447${issue2.keys.length > 1 ? "\u0438" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u043A\u043B\u044E\u0447 \u0432 ${issue2.origin}`;
            case "invalid_union":
              return "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0432\u0445\u043E\u0434\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435";
            case "invalid_element":
              return `\u041D\u0435\u0432\u0435\u0440\u043D\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435 \u0432 ${issue2.origin}`;
            default:
              return `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0432\u0445\u043E\u0434\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/sl.js
  function sl_default() {
    return {
      localeError: error30()
    };
  }
  var error30;
  var init_sl = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/sl.js"() {
      init_util();
      error30 = () => {
        const Sizable = {
          string: { unit: "znakov", verb: "imeti" },
          file: { unit: "bajtov", verb: "imeti" },
          array: { unit: "elementov", verb: "imeti" },
          set: { unit: "elementov", verb: "imeti" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "\u0161tevilo";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "tabela";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "vnos",
          email: "e-po\u0161tni naslov",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO datum in \u010Das",
          date: "ISO datum",
          time: "ISO \u010Das",
          duration: "ISO trajanje",
          ipv4: "IPv4 naslov",
          ipv6: "IPv6 naslov",
          cidrv4: "obseg IPv4",
          cidrv6: "obseg IPv6",
          base64: "base64 kodiran niz",
          base64url: "base64url kodiran niz",
          json_string: "JSON niz",
          e164: "E.164 \u0161tevilka",
          jwt: "JWT",
          template_literal: "vnos"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Neveljaven vnos: pri\u010Dakovano ${issue2.expected}, prejeto ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Neveljaven vnos: pri\u010Dakovano ${stringifyPrimitive(issue2.values[0])}`;
              return `Neveljavna mo\u017Enost: pri\u010Dakovano eno izmed ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Preveliko: pri\u010Dakovano, da bo ${issue2.origin ?? "vrednost"} imelo ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementov"}`;
              return `Preveliko: pri\u010Dakovano, da bo ${issue2.origin ?? "vrednost"} ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Premajhno: pri\u010Dakovano, da bo ${issue2.origin} imelo ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `Premajhno: pri\u010Dakovano, da bo ${issue2.origin} ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `Neveljaven niz: mora se za\u010Deti z "${_issue.prefix}"`;
              }
              if (_issue.format === "ends_with")
                return `Neveljaven niz: mora se kon\u010Dati z "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Neveljaven niz: mora vsebovati "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Neveljaven niz: mora ustrezati vzorcu ${_issue.pattern}`;
              return `Neveljaven ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `Neveljavno \u0161tevilo: mora biti ve\u010Dkratnik ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Neprepoznan${issue2.keys.length > 1 ? "i klju\u010Di" : " klju\u010D"}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Neveljaven klju\u010D v ${issue2.origin}`;
            case "invalid_union":
              return "Neveljaven vnos";
            case "invalid_element":
              return `Neveljavna vrednost v ${issue2.origin}`;
            default:
              return "Neveljaven vnos";
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/sv.js
  function sv_default() {
    return {
      localeError: error31()
    };
  }
  var error31;
  var init_sv = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/sv.js"() {
      init_util();
      error31 = () => {
        const Sizable = {
          string: { unit: "tecken", verb: "att ha" },
          file: { unit: "bytes", verb: "att ha" },
          array: { unit: "objekt", verb: "att inneh\xE5lla" },
          set: { unit: "objekt", verb: "att inneh\xE5lla" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "antal";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "lista";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "regulj\xE4rt uttryck",
          email: "e-postadress",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO-datum och tid",
          date: "ISO-datum",
          time: "ISO-tid",
          duration: "ISO-varaktighet",
          ipv4: "IPv4-intervall",
          ipv6: "IPv6-intervall",
          cidrv4: "IPv4-spektrum",
          cidrv6: "IPv6-spektrum",
          base64: "base64-kodad str\xE4ng",
          base64url: "base64url-kodad str\xE4ng",
          json_string: "JSON-str\xE4ng",
          e164: "E.164-nummer",
          jwt: "JWT",
          template_literal: "mall-literal"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Ogiltig inmatning: f\xF6rv\xE4ntat ${issue2.expected}, fick ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Ogiltig inmatning: f\xF6rv\xE4ntat ${stringifyPrimitive(issue2.values[0])}`;
              return `Ogiltigt val: f\xF6rv\xE4ntade en av ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `F\xF6r stor(t): f\xF6rv\xE4ntade ${issue2.origin ?? "v\xE4rdet"} att ha ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "element"}`;
              }
              return `F\xF6r stor(t): f\xF6rv\xE4ntat ${issue2.origin ?? "v\xE4rdet"} att ha ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `F\xF6r lite(t): f\xF6rv\xE4ntade ${issue2.origin ?? "v\xE4rdet"} att ha ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `F\xF6r lite(t): f\xF6rv\xE4ntade ${issue2.origin ?? "v\xE4rdet"} att ha ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `Ogiltig str\xE4ng: m\xE5ste b\xF6rja med "${_issue.prefix}"`;
              }
              if (_issue.format === "ends_with")
                return `Ogiltig str\xE4ng: m\xE5ste sluta med "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Ogiltig str\xE4ng: m\xE5ste inneh\xE5lla "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Ogiltig str\xE4ng: m\xE5ste matcha m\xF6nstret "${_issue.pattern}"`;
              return `Ogiltig(t) ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `Ogiltigt tal: m\xE5ste vara en multipel av ${issue2.divisor}`;
            case "unrecognized_keys":
              return `${issue2.keys.length > 1 ? "Ok\xE4nda nycklar" : "Ok\xE4nd nyckel"}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Ogiltig nyckel i ${issue2.origin ?? "v\xE4rdet"}`;
            case "invalid_union":
              return "Ogiltig input";
            case "invalid_element":
              return `Ogiltigt v\xE4rde i ${issue2.origin ?? "v\xE4rdet"}`;
            default:
              return `Ogiltig input`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ta.js
  function ta_default() {
    return {
      localeError: error32()
    };
  }
  var error32;
  var init_ta = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ta.js"() {
      init_util();
      error32 = () => {
        const Sizable = {
          string: { unit: "\u0B8E\u0BB4\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0B95\u0BCD\u0B95\u0BB3\u0BCD", verb: "\u0B95\u0BCA\u0BA3\u0BCD\u0B9F\u0BBF\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD" },
          file: { unit: "\u0BAA\u0BC8\u0B9F\u0BCD\u0B9F\u0BC1\u0B95\u0BB3\u0BCD", verb: "\u0B95\u0BCA\u0BA3\u0BCD\u0B9F\u0BBF\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD" },
          array: { unit: "\u0B89\u0BB1\u0BC1\u0BAA\u0BCD\u0BAA\u0BC1\u0B95\u0BB3\u0BCD", verb: "\u0B95\u0BCA\u0BA3\u0BCD\u0B9F\u0BBF\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD" },
          set: { unit: "\u0B89\u0BB1\u0BC1\u0BAA\u0BCD\u0BAA\u0BC1\u0B95\u0BB3\u0BCD", verb: "\u0B95\u0BCA\u0BA3\u0BCD\u0B9F\u0BBF\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "\u0B8E\u0BA3\u0BCD \u0B85\u0BB2\u0BCD\u0BB2\u0BBE\u0BA4\u0BA4\u0BC1" : "\u0B8E\u0BA3\u0BCD";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "\u0B85\u0BA3\u0BBF";
              }
              if (data === null) {
                return "\u0BB5\u0BC6\u0BB1\u0BC1\u0BAE\u0BC8";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u0B89\u0BB3\u0BCD\u0BB3\u0BC0\u0B9F\u0BC1",
          email: "\u0BAE\u0BBF\u0BA9\u0BCD\u0BA9\u0B9E\u0BCD\u0B9A\u0BB2\u0BCD \u0BAE\u0BC1\u0B95\u0BB5\u0BB0\u0BBF",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO \u0BA4\u0BC7\u0BA4\u0BBF \u0BA8\u0BC7\u0BB0\u0BAE\u0BCD",
          date: "ISO \u0BA4\u0BC7\u0BA4\u0BBF",
          time: "ISO \u0BA8\u0BC7\u0BB0\u0BAE\u0BCD",
          duration: "ISO \u0B95\u0BBE\u0BB2 \u0B85\u0BB3\u0BB5\u0BC1",
          ipv4: "IPv4 \u0BAE\u0BC1\u0B95\u0BB5\u0BB0\u0BBF",
          ipv6: "IPv6 \u0BAE\u0BC1\u0B95\u0BB5\u0BB0\u0BBF",
          cidrv4: "IPv4 \u0BB5\u0BB0\u0BAE\u0BCD\u0BAA\u0BC1",
          cidrv6: "IPv6 \u0BB5\u0BB0\u0BAE\u0BCD\u0BAA\u0BC1",
          base64: "base64-encoded \u0B9A\u0BB0\u0BAE\u0BCD",
          base64url: "base64url-encoded \u0B9A\u0BB0\u0BAE\u0BCD",
          json_string: "JSON \u0B9A\u0BB0\u0BAE\u0BCD",
          e164: "E.164 \u0B8E\u0BA3\u0BCD",
          jwt: "JWT",
          template_literal: "input"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B89\u0BB3\u0BCD\u0BB3\u0BC0\u0B9F\u0BC1: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${issue2.expected}, \u0BAA\u0BC6\u0BB1\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B89\u0BB3\u0BCD\u0BB3\u0BC0\u0B9F\u0BC1: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${stringifyPrimitive(issue2.values[0])}`;
              return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0BB5\u0BBF\u0BB0\u0BC1\u0BAA\u0BCD\u0BAA\u0BAE\u0BCD: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${joinValues(issue2.values, "|")} \u0B87\u0BB2\u0BCD \u0B92\u0BA9\u0BCD\u0BB1\u0BC1`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u0BAE\u0BBF\u0B95 \u0BAA\u0BC6\u0BB0\u0BBF\u0BAF\u0BA4\u0BC1: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${issue2.origin ?? "\u0BAE\u0BA4\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1"} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u0B89\u0BB1\u0BC1\u0BAA\u0BCD\u0BAA\u0BC1\u0B95\u0BB3\u0BCD"} \u0B86\u0B95 \u0B87\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
              }
              return `\u0BAE\u0BBF\u0B95 \u0BAA\u0BC6\u0BB0\u0BBF\u0BAF\u0BA4\u0BC1: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${issue2.origin ?? "\u0BAE\u0BA4\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1"} ${adj}${issue2.maximum.toString()} \u0B86\u0B95 \u0B87\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u0BAE\u0BBF\u0B95\u0B9A\u0BCD \u0B9A\u0BBF\u0BB1\u0BBF\u0BAF\u0BA4\u0BC1: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${issue2.origin} ${adj}${issue2.minimum.toString()} ${sizing.unit} \u0B86\u0B95 \u0B87\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
              }
              return `\u0BAE\u0BBF\u0B95\u0B9A\u0BCD \u0B9A\u0BBF\u0BB1\u0BBF\u0BAF\u0BA4\u0BC1: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${issue2.origin} ${adj}${issue2.minimum.toString()} \u0B86\u0B95 \u0B87\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B9A\u0BB0\u0BAE\u0BCD: "${_issue.prefix}" \u0B87\u0BB2\u0BCD \u0BA4\u0BCA\u0B9F\u0B99\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
              if (_issue.format === "ends_with")
                return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B9A\u0BB0\u0BAE\u0BCD: "${_issue.suffix}" \u0B87\u0BB2\u0BCD \u0BAE\u0BC1\u0B9F\u0BBF\u0BB5\u0B9F\u0BC8\u0BAF \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
              if (_issue.format === "includes")
                return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B9A\u0BB0\u0BAE\u0BCD: "${_issue.includes}" \u0B90 \u0B89\u0BB3\u0BCD\u0BB3\u0B9F\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
              if (_issue.format === "regex")
                return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B9A\u0BB0\u0BAE\u0BCD: ${_issue.pattern} \u0BAE\u0BC1\u0BB1\u0BC8\u0BAA\u0BBE\u0B9F\u0BCD\u0B9F\u0BC1\u0B9F\u0BA9\u0BCD \u0BAA\u0BCA\u0BB0\u0BC1\u0BA8\u0BCD\u0BA4 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
              return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B8E\u0BA3\u0BCD: ${issue2.divisor} \u0B87\u0BA9\u0BCD \u0BAA\u0BB2\u0BAE\u0BBE\u0B95 \u0B87\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
            case "unrecognized_keys":
              return `\u0B85\u0B9F\u0BC8\u0BAF\u0BBE\u0BB3\u0BAE\u0BCD \u0BA4\u0BC6\u0BB0\u0BBF\u0BAF\u0BBE\u0BA4 \u0BB5\u0BBF\u0B9A\u0BC8${issue2.keys.length > 1 ? "\u0B95\u0BB3\u0BCD" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `${issue2.origin} \u0B87\u0BB2\u0BCD \u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0BB5\u0BBF\u0B9A\u0BC8`;
            case "invalid_union":
              return "\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B89\u0BB3\u0BCD\u0BB3\u0BC0\u0B9F\u0BC1";
            case "invalid_element":
              return `${issue2.origin} \u0B87\u0BB2\u0BCD \u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0BAE\u0BA4\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1`;
            default:
              return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B89\u0BB3\u0BCD\u0BB3\u0BC0\u0B9F\u0BC1`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/th.js
  function th_default() {
    return {
      localeError: error33()
    };
  }
  var error33;
  var init_th = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/th.js"() {
      init_util();
      error33 = () => {
        const Sizable = {
          string: { unit: "\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23", verb: "\u0E04\u0E27\u0E23\u0E21\u0E35" },
          file: { unit: "\u0E44\u0E1A\u0E15\u0E4C", verb: "\u0E04\u0E27\u0E23\u0E21\u0E35" },
          array: { unit: "\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23", verb: "\u0E04\u0E27\u0E23\u0E21\u0E35" },
          set: { unit: "\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23", verb: "\u0E04\u0E27\u0E23\u0E21\u0E35" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02 (NaN)" : "\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "\u0E2D\u0E32\u0E23\u0E4C\u0E40\u0E23\u0E22\u0E4C (Array)";
              }
              if (data === null) {
                return "\u0E44\u0E21\u0E48\u0E21\u0E35\u0E04\u0E48\u0E32 (null)";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E17\u0E35\u0E48\u0E1B\u0E49\u0E2D\u0E19",
          email: "\u0E17\u0E35\u0E48\u0E2D\u0E22\u0E39\u0E48\u0E2D\u0E35\u0E40\u0E21\u0E25",
          url: "URL",
          emoji: "\u0E2D\u0E34\u0E42\u0E21\u0E08\u0E34",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "\u0E27\u0E31\u0E19\u0E17\u0E35\u0E48\u0E40\u0E27\u0E25\u0E32\u0E41\u0E1A\u0E1A ISO",
          date: "\u0E27\u0E31\u0E19\u0E17\u0E35\u0E48\u0E41\u0E1A\u0E1A ISO",
          time: "\u0E40\u0E27\u0E25\u0E32\u0E41\u0E1A\u0E1A ISO",
          duration: "\u0E0A\u0E48\u0E27\u0E07\u0E40\u0E27\u0E25\u0E32\u0E41\u0E1A\u0E1A ISO",
          ipv4: "\u0E17\u0E35\u0E48\u0E2D\u0E22\u0E39\u0E48 IPv4",
          ipv6: "\u0E17\u0E35\u0E48\u0E2D\u0E22\u0E39\u0E48 IPv6",
          cidrv4: "\u0E0A\u0E48\u0E27\u0E07 IP \u0E41\u0E1A\u0E1A IPv4",
          cidrv6: "\u0E0A\u0E48\u0E27\u0E07 IP \u0E41\u0E1A\u0E1A IPv6",
          base64: "\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E41\u0E1A\u0E1A Base64",
          base64url: "\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E41\u0E1A\u0E1A Base64 \u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A URL",
          json_string: "\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E41\u0E1A\u0E1A JSON",
          e164: "\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E42\u0E17\u0E23\u0E28\u0E31\u0E1E\u0E17\u0E4C\u0E23\u0E30\u0E2B\u0E27\u0E48\u0E32\u0E07\u0E1B\u0E23\u0E30\u0E40\u0E17\u0E28 (E.164)",
          jwt: "\u0E42\u0E17\u0E40\u0E04\u0E19 JWT",
          template_literal: "\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E17\u0E35\u0E48\u0E1B\u0E49\u0E2D\u0E19"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u0E1B\u0E23\u0E30\u0E40\u0E20\u0E17\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E04\u0E27\u0E23\u0E40\u0E1B\u0E47\u0E19 ${issue2.expected} \u0E41\u0E15\u0E48\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\u0E04\u0E48\u0E32\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E04\u0E27\u0E23\u0E40\u0E1B\u0E47\u0E19 ${stringifyPrimitive(issue2.values[0])}`;
              return `\u0E15\u0E31\u0E27\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E04\u0E27\u0E23\u0E40\u0E1B\u0E47\u0E19\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E43\u0E19 ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "\u0E44\u0E21\u0E48\u0E40\u0E01\u0E34\u0E19" : "\u0E19\u0E49\u0E2D\u0E22\u0E01\u0E27\u0E48\u0E32";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\u0E40\u0E01\u0E34\u0E19\u0E01\u0E33\u0E2B\u0E19\u0E14: ${issue2.origin ?? "\u0E04\u0E48\u0E32"} \u0E04\u0E27\u0E23\u0E21\u0E35${adj} ${issue2.maximum.toString()} ${sizing.unit ?? "\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23"}`;
              return `\u0E40\u0E01\u0E34\u0E19\u0E01\u0E33\u0E2B\u0E19\u0E14: ${issue2.origin ?? "\u0E04\u0E48\u0E32"} \u0E04\u0E27\u0E23\u0E21\u0E35${adj} ${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? "\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E19\u0E49\u0E2D\u0E22" : "\u0E21\u0E32\u0E01\u0E01\u0E27\u0E48\u0E32";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u0E19\u0E49\u0E2D\u0E22\u0E01\u0E27\u0E48\u0E32\u0E01\u0E33\u0E2B\u0E19\u0E14: ${issue2.origin} \u0E04\u0E27\u0E23\u0E21\u0E35${adj} ${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `\u0E19\u0E49\u0E2D\u0E22\u0E01\u0E27\u0E48\u0E32\u0E01\u0E33\u0E2B\u0E19\u0E14: ${issue2.origin} \u0E04\u0E27\u0E23\u0E21\u0E35${adj} ${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E15\u0E49\u0E2D\u0E07\u0E02\u0E36\u0E49\u0E19\u0E15\u0E49\u0E19\u0E14\u0E49\u0E27\u0E22 "${_issue.prefix}"`;
              }
              if (_issue.format === "ends_with")
                return `\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E15\u0E49\u0E2D\u0E07\u0E25\u0E07\u0E17\u0E49\u0E32\u0E22\u0E14\u0E49\u0E27\u0E22 "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E15\u0E49\u0E2D\u0E07\u0E21\u0E35 "${_issue.includes}" \u0E2D\u0E22\u0E39\u0E48\u0E43\u0E19\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21`;
              if (_issue.format === "regex")
                return `\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E15\u0E49\u0E2D\u0E07\u0E15\u0E23\u0E07\u0E01\u0E31\u0E1A\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E17\u0E35\u0E48\u0E01\u0E33\u0E2B\u0E19\u0E14 ${_issue.pattern}`;
              return `\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E15\u0E49\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E08\u0E33\u0E19\u0E27\u0E19\u0E17\u0E35\u0E48\u0E2B\u0E32\u0E23\u0E14\u0E49\u0E27\u0E22 ${issue2.divisor} \u0E44\u0E14\u0E49\u0E25\u0E07\u0E15\u0E31\u0E27`;
            case "unrecognized_keys":
              return `\u0E1E\u0E1A\u0E04\u0E35\u0E22\u0E4C\u0E17\u0E35\u0E48\u0E44\u0E21\u0E48\u0E23\u0E39\u0E49\u0E08\u0E31\u0E01: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `\u0E04\u0E35\u0E22\u0E4C\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07\u0E43\u0E19 ${issue2.origin}`;
            case "invalid_union":
              return "\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E44\u0E21\u0E48\u0E15\u0E23\u0E07\u0E01\u0E31\u0E1A\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E22\u0E39\u0E40\u0E19\u0E35\u0E22\u0E19\u0E17\u0E35\u0E48\u0E01\u0E33\u0E2B\u0E19\u0E14\u0E44\u0E27\u0E49";
            case "invalid_element":
              return `\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07\u0E43\u0E19 ${issue2.origin}`;
            default:
              return `\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/tr.js
  function tr_default() {
    return {
      localeError: error34()
    };
  }
  var parsedType3, error34;
  var init_tr = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/tr.js"() {
      init_util();
      parsedType3 = (data) => {
        const t = typeof data;
        switch (t) {
          case "number": {
            return Number.isNaN(data) ? "NaN" : "number";
          }
          case "object": {
            if (Array.isArray(data)) {
              return "array";
            }
            if (data === null) {
              return "null";
            }
            if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
              return data.constructor.name;
            }
          }
        }
        return t;
      };
      error34 = () => {
        const Sizable = {
          string: { unit: "karakter", verb: "olmal\u0131" },
          file: { unit: "bayt", verb: "olmal\u0131" },
          array: { unit: "\xF6\u011Fe", verb: "olmal\u0131" },
          set: { unit: "\xF6\u011Fe", verb: "olmal\u0131" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const Nouns = {
          regex: "girdi",
          email: "e-posta adresi",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO tarih ve saat",
          date: "ISO tarih",
          time: "ISO saat",
          duration: "ISO s\xFCre",
          ipv4: "IPv4 adresi",
          ipv6: "IPv6 adresi",
          cidrv4: "IPv4 aral\u0131\u011F\u0131",
          cidrv6: "IPv6 aral\u0131\u011F\u0131",
          base64: "base64 ile \u015Fifrelenmi\u015F metin",
          base64url: "base64url ile \u015Fifrelenmi\u015F metin",
          json_string: "JSON dizesi",
          e164: "E.164 say\u0131s\u0131",
          jwt: "JWT",
          template_literal: "\u015Eablon dizesi"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `Ge\xE7ersiz de\u011Fer: beklenen ${issue2.expected}, al\u0131nan ${parsedType3(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `Ge\xE7ersiz de\u011Fer: beklenen ${stringifyPrimitive(issue2.values[0])}`;
              return `Ge\xE7ersiz se\xE7enek: a\u015Fa\u011F\u0131dakilerden biri olmal\u0131: ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\xC7ok b\xFCy\xFCk: beklenen ${issue2.origin ?? "de\u011Fer"} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\xF6\u011Fe"}`;
              return `\xC7ok b\xFCy\xFCk: beklenen ${issue2.origin ?? "de\u011Fer"} ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\xC7ok k\xFC\xE7\xFCk: beklenen ${issue2.origin} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              return `\xC7ok k\xFC\xE7\xFCk: beklenen ${issue2.origin} ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `Ge\xE7ersiz metin: "${_issue.prefix}" ile ba\u015Flamal\u0131`;
              if (_issue.format === "ends_with")
                return `Ge\xE7ersiz metin: "${_issue.suffix}" ile bitmeli`;
              if (_issue.format === "includes")
                return `Ge\xE7ersiz metin: "${_issue.includes}" i\xE7ermeli`;
              if (_issue.format === "regex")
                return `Ge\xE7ersiz metin: ${_issue.pattern} desenine uymal\u0131`;
              return `Ge\xE7ersiz ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `Ge\xE7ersiz say\u0131: ${issue2.divisor} ile tam b\xF6l\xFCnebilmeli`;
            case "unrecognized_keys":
              return `Tan\u0131nmayan anahtar${issue2.keys.length > 1 ? "lar" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `${issue2.origin} i\xE7inde ge\xE7ersiz anahtar`;
            case "invalid_union":
              return "Ge\xE7ersiz de\u011Fer";
            case "invalid_element":
              return `${issue2.origin} i\xE7inde ge\xE7ersiz de\u011Fer`;
            default:
              return `Ge\xE7ersiz de\u011Fer`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ua.js
  function ua_default() {
    return {
      localeError: error35()
    };
  }
  var error35;
  var init_ua = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ua.js"() {
      init_util();
      error35 = () => {
        const Sizable = {
          string: { unit: "\u0441\u0438\u043C\u0432\u043E\u043B\u0456\u0432", verb: "\u043C\u0430\u0442\u0438\u043C\u0435" },
          file: { unit: "\u0431\u0430\u0439\u0442\u0456\u0432", verb: "\u043C\u0430\u0442\u0438\u043C\u0435" },
          array: { unit: "\u0435\u043B\u0435\u043C\u0435\u043D\u0442\u0456\u0432", verb: "\u043C\u0430\u0442\u0438\u043C\u0435" },
          set: { unit: "\u0435\u043B\u0435\u043C\u0435\u043D\u0442\u0456\u0432", verb: "\u043C\u0430\u0442\u0438\u043C\u0435" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "\u0447\u0438\u0441\u043B\u043E";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "\u043C\u0430\u0441\u0438\u0432";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u0432\u0445\u0456\u0434\u043D\u0456 \u0434\u0430\u043D\u0456",
          email: "\u0430\u0434\u0440\u0435\u0441\u0430 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u043D\u043E\u0457 \u043F\u043E\u0448\u0442\u0438",
          url: "URL",
          emoji: "\u0435\u043C\u043E\u0434\u0437\u0456",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "\u0434\u0430\u0442\u0430 \u0442\u0430 \u0447\u0430\u0441 ISO",
          date: "\u0434\u0430\u0442\u0430 ISO",
          time: "\u0447\u0430\u0441 ISO",
          duration: "\u0442\u0440\u0438\u0432\u0430\u043B\u0456\u0441\u0442\u044C ISO",
          ipv4: "\u0430\u0434\u0440\u0435\u0441\u0430 IPv4",
          ipv6: "\u0430\u0434\u0440\u0435\u0441\u0430 IPv6",
          cidrv4: "\u0434\u0456\u0430\u043F\u0430\u0437\u043E\u043D IPv4",
          cidrv6: "\u0434\u0456\u0430\u043F\u0430\u0437\u043E\u043D IPv6",
          base64: "\u0440\u044F\u0434\u043E\u043A \u0443 \u043A\u043E\u0434\u0443\u0432\u0430\u043D\u043D\u0456 base64",
          base64url: "\u0440\u044F\u0434\u043E\u043A \u0443 \u043A\u043E\u0434\u0443\u0432\u0430\u043D\u043D\u0456 base64url",
          json_string: "\u0440\u044F\u0434\u043E\u043A JSON",
          e164: "\u043D\u043E\u043C\u0435\u0440 E.164",
          jwt: "JWT",
          template_literal: "\u0432\u0445\u0456\u0434\u043D\u0456 \u0434\u0430\u043D\u0456"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0456 \u0432\u0445\u0456\u0434\u043D\u0456 \u0434\u0430\u043D\u0456: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F ${issue2.expected}, \u043E\u0442\u0440\u0438\u043C\u0430\u043D\u043E ${parsedType4(issue2.input)}`;
            // return `Неправильні вхідні дані: очікується ${issue.expected}, отримано ${util.getParsedType(issue.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0456 \u0432\u0445\u0456\u0434\u043D\u0456 \u0434\u0430\u043D\u0456: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F ${stringifyPrimitive(issue2.values[0])}`;
              return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0430 \u043E\u043F\u0446\u0456\u044F: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F \u043E\u0434\u043D\u0435 \u0437 ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\u0417\u0430\u043D\u0430\u0434\u0442\u043E \u0432\u0435\u043B\u0438\u043A\u0435: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F, \u0449\u043E ${issue2.origin ?? "\u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F"} ${sizing.verb} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u0435\u043B\u0435\u043C\u0435\u043D\u0442\u0456\u0432"}`;
              return `\u0417\u0430\u043D\u0430\u0434\u0442\u043E \u0432\u0435\u043B\u0438\u043A\u0435: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F, \u0449\u043E ${issue2.origin ?? "\u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F"} \u0431\u0443\u0434\u0435 ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u0417\u0430\u043D\u0430\u0434\u0442\u043E \u043C\u0430\u043B\u0435: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F, \u0449\u043E ${issue2.origin} ${sizing.verb} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `\u0417\u0430\u043D\u0430\u0434\u0442\u043E \u043C\u0430\u043B\u0435: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F, \u0449\u043E ${issue2.origin} \u0431\u0443\u0434\u0435 ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0438\u0439 \u0440\u044F\u0434\u043E\u043A: \u043F\u043E\u0432\u0438\u043D\u0435\u043D \u043F\u043E\u0447\u0438\u043D\u0430\u0442\u0438\u0441\u044F \u0437 "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0438\u0439 \u0440\u044F\u0434\u043E\u043A: \u043F\u043E\u0432\u0438\u043D\u0435\u043D \u0437\u0430\u043A\u0456\u043D\u0447\u0443\u0432\u0430\u0442\u0438\u0441\u044F \u043D\u0430 "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0438\u0439 \u0440\u044F\u0434\u043E\u043A: \u043F\u043E\u0432\u0438\u043D\u0435\u043D \u043C\u0456\u0441\u0442\u0438\u0442\u0438 "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0438\u0439 \u0440\u044F\u0434\u043E\u043A: \u043F\u043E\u0432\u0438\u043D\u0435\u043D \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0430\u0442\u0438 \u0448\u0430\u0431\u043B\u043E\u043D\u0443 ${_issue.pattern}`;
              return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0438\u0439 ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0435 \u0447\u0438\u0441\u043B\u043E: \u043F\u043E\u0432\u0438\u043D\u043D\u043E \u0431\u0443\u0442\u0438 \u043A\u0440\u0430\u0442\u043D\u0438\u043C ${issue2.divisor}`;
            case "unrecognized_keys":
              return `\u041D\u0435\u0440\u043E\u0437\u043F\u0456\u0437\u043D\u0430\u043D\u0438\u0439 \u043A\u043B\u044E\u0447${issue2.keys.length > 1 ? "\u0456" : ""}: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0438\u0439 \u043A\u043B\u044E\u0447 \u0443 ${issue2.origin}`;
            case "invalid_union":
              return "\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0456 \u0432\u0445\u0456\u0434\u043D\u0456 \u0434\u0430\u043D\u0456";
            case "invalid_element":
              return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F \u0443 ${issue2.origin}`;
            default:
              return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0456 \u0432\u0445\u0456\u0434\u043D\u0456 \u0434\u0430\u043D\u0456`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ur.js
  function ur_default() {
    return {
      localeError: error36()
    };
  }
  var error36;
  var init_ur = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/ur.js"() {
      init_util();
      error36 = () => {
        const Sizable = {
          string: { unit: "\u062D\u0631\u0648\u0641", verb: "\u06C1\u0648\u0646\u0627" },
          file: { unit: "\u0628\u0627\u0626\u0679\u0633", verb: "\u06C1\u0648\u0646\u0627" },
          array: { unit: "\u0622\u0626\u0679\u0645\u0632", verb: "\u06C1\u0648\u0646\u0627" },
          set: { unit: "\u0622\u0626\u0679\u0645\u0632", verb: "\u06C1\u0648\u0646\u0627" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "\u0646\u0645\u0628\u0631";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "\u0622\u0631\u06D2";
              }
              if (data === null) {
                return "\u0646\u0644";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u0627\u0646 \u067E\u0679",
          email: "\u0627\u06CC \u0645\u06CC\u0644 \u0627\u06CC\u0688\u0631\u06CC\u0633",
          url: "\u06CC\u0648 \u0622\u0631 \u0627\u06CC\u0644",
          emoji: "\u0627\u06CC\u0645\u0648\u062C\u06CC",
          uuid: "\u06CC\u0648 \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC",
          uuidv4: "\u06CC\u0648 \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC \u0648\u06CC 4",
          uuidv6: "\u06CC\u0648 \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC \u0648\u06CC 6",
          nanoid: "\u0646\u06CC\u0646\u0648 \u0622\u0626\u06CC \u0688\u06CC",
          guid: "\u062C\u06CC \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC",
          cuid: "\u0633\u06CC \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC",
          cuid2: "\u0633\u06CC \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC 2",
          ulid: "\u06CC\u0648 \u0627\u06CC\u0644 \u0622\u0626\u06CC \u0688\u06CC",
          xid: "\u0627\u06CC\u06A9\u0633 \u0622\u0626\u06CC \u0688\u06CC",
          ksuid: "\u06A9\u06D2 \u0627\u06CC\u0633 \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC",
          datetime: "\u0622\u0626\u06CC \u0627\u06CC\u0633 \u0627\u0648 \u0688\u06CC\u0679 \u0679\u0627\u0626\u0645",
          date: "\u0622\u0626\u06CC \u0627\u06CC\u0633 \u0627\u0648 \u062A\u0627\u0631\u06CC\u062E",
          time: "\u0622\u0626\u06CC \u0627\u06CC\u0633 \u0627\u0648 \u0648\u0642\u062A",
          duration: "\u0622\u0626\u06CC \u0627\u06CC\u0633 \u0627\u0648 \u0645\u062F\u062A",
          ipv4: "\u0622\u0626\u06CC \u067E\u06CC \u0648\u06CC 4 \u0627\u06CC\u0688\u0631\u06CC\u0633",
          ipv6: "\u0622\u0626\u06CC \u067E\u06CC \u0648\u06CC 6 \u0627\u06CC\u0688\u0631\u06CC\u0633",
          cidrv4: "\u0622\u0626\u06CC \u067E\u06CC \u0648\u06CC 4 \u0631\u06CC\u0646\u062C",
          cidrv6: "\u0622\u0626\u06CC \u067E\u06CC \u0648\u06CC 6 \u0631\u06CC\u0646\u062C",
          base64: "\u0628\u06CC\u0633 64 \u0627\u0646 \u06A9\u0648\u0688\u0688 \u0633\u0679\u0631\u0646\u06AF",
          base64url: "\u0628\u06CC\u0633 64 \u06CC\u0648 \u0622\u0631 \u0627\u06CC\u0644 \u0627\u0646 \u06A9\u0648\u0688\u0688 \u0633\u0679\u0631\u0646\u06AF",
          json_string: "\u062C\u06D2 \u0627\u06CC\u0633 \u0627\u0648 \u0627\u06CC\u0646 \u0633\u0679\u0631\u0646\u06AF",
          e164: "\u0627\u06CC 164 \u0646\u0645\u0628\u0631",
          jwt: "\u062C\u06D2 \u0688\u0628\u0644\u06CC\u0648 \u0679\u06CC",
          template_literal: "\u0627\u0646 \u067E\u0679"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u063A\u0644\u0637 \u0627\u0646 \u067E\u0679: ${issue2.expected} \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u0627\u060C ${parsedType4(issue2.input)} \u0645\u0648\u0635\u0648\u0644 \u06C1\u0648\u0627`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\u063A\u0644\u0637 \u0627\u0646 \u067E\u0679: ${stringifyPrimitive(issue2.values[0])} \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u0627`;
              return `\u063A\u0644\u0637 \u0622\u067E\u0634\u0646: ${joinValues(issue2.values, "|")} \u0645\u06CC\u06BA \u0633\u06D2 \u0627\u06CC\u06A9 \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u0627`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\u0628\u06C1\u062A \u0628\u0691\u0627: ${issue2.origin ?? "\u0648\u06CC\u0644\u06CC\u0648"} \u06A9\u06D2 ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u0639\u0646\u0627\u0635\u0631"} \u06C1\u0648\u0646\u06D2 \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u06D2`;
              return `\u0628\u06C1\u062A \u0628\u0691\u0627: ${issue2.origin ?? "\u0648\u06CC\u0644\u06CC\u0648"} \u06A9\u0627 ${adj}${issue2.maximum.toString()} \u06C1\u0648\u0646\u0627 \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u0627`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u0628\u06C1\u062A \u0686\u06BE\u0648\u0679\u0627: ${issue2.origin} \u06A9\u06D2 ${adj}${issue2.minimum.toString()} ${sizing.unit} \u06C1\u0648\u0646\u06D2 \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u06D2`;
              }
              return `\u0628\u06C1\u062A \u0686\u06BE\u0648\u0679\u0627: ${issue2.origin} \u06A9\u0627 ${adj}${issue2.minimum.toString()} \u06C1\u0648\u0646\u0627 \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u0627`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `\u063A\u0644\u0637 \u0633\u0679\u0631\u0646\u06AF: "${_issue.prefix}" \u0633\u06D2 \u0634\u0631\u0648\u0639 \u06C1\u0648\u0646\u0627 \u0686\u0627\u06C1\u06CC\u06D2`;
              }
              if (_issue.format === "ends_with")
                return `\u063A\u0644\u0637 \u0633\u0679\u0631\u0646\u06AF: "${_issue.suffix}" \u067E\u0631 \u062E\u062A\u0645 \u06C1\u0648\u0646\u0627 \u0686\u0627\u06C1\u06CC\u06D2`;
              if (_issue.format === "includes")
                return `\u063A\u0644\u0637 \u0633\u0679\u0631\u0646\u06AF: "${_issue.includes}" \u0634\u0627\u0645\u0644 \u06C1\u0648\u0646\u0627 \u0686\u0627\u06C1\u06CC\u06D2`;
              if (_issue.format === "regex")
                return `\u063A\u0644\u0637 \u0633\u0679\u0631\u0646\u06AF: \u067E\u06CC\u0679\u0631\u0646 ${_issue.pattern} \u0633\u06D2 \u0645\u06CC\u0686 \u06C1\u0648\u0646\u0627 \u0686\u0627\u06C1\u06CC\u06D2`;
              return `\u063A\u0644\u0637 ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `\u063A\u0644\u0637 \u0646\u0645\u0628\u0631: ${issue2.divisor} \u06A9\u0627 \u0645\u0636\u0627\u0639\u0641 \u06C1\u0648\u0646\u0627 \u0686\u0627\u06C1\u06CC\u06D2`;
            case "unrecognized_keys":
              return `\u063A\u06CC\u0631 \u062A\u0633\u0644\u06CC\u0645 \u0634\u062F\u06C1 \u06A9\u06CC${issue2.keys.length > 1 ? "\u0632" : ""}: ${joinValues(issue2.keys, "\u060C ")}`;
            case "invalid_key":
              return `${issue2.origin} \u0645\u06CC\u06BA \u063A\u0644\u0637 \u06A9\u06CC`;
            case "invalid_union":
              return "\u063A\u0644\u0637 \u0627\u0646 \u067E\u0679";
            case "invalid_element":
              return `${issue2.origin} \u0645\u06CC\u06BA \u063A\u0644\u0637 \u0648\u06CC\u0644\u06CC\u0648`;
            default:
              return `\u063A\u0644\u0637 \u0627\u0646 \u067E\u0679`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/vi.js
  function vi_default() {
    return {
      localeError: error37()
    };
  }
  var error37;
  var init_vi = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/vi.js"() {
      init_util();
      error37 = () => {
        const Sizable = {
          string: { unit: "k\xFD t\u1EF1", verb: "c\xF3" },
          file: { unit: "byte", verb: "c\xF3" },
          array: { unit: "ph\u1EA7n t\u1EED", verb: "c\xF3" },
          set: { unit: "ph\u1EA7n t\u1EED", verb: "c\xF3" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "s\u1ED1";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "m\u1EA3ng";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u0111\u1EA7u v\xE0o",
          email: "\u0111\u1ECBa ch\u1EC9 email",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ng\xE0y gi\u1EDD ISO",
          date: "ng\xE0y ISO",
          time: "gi\u1EDD ISO",
          duration: "kho\u1EA3ng th\u1EDDi gian ISO",
          ipv4: "\u0111\u1ECBa ch\u1EC9 IPv4",
          ipv6: "\u0111\u1ECBa ch\u1EC9 IPv6",
          cidrv4: "d\u1EA3i IPv4",
          cidrv6: "d\u1EA3i IPv6",
          base64: "chu\u1ED7i m\xE3 h\xF3a base64",
          base64url: "chu\u1ED7i m\xE3 h\xF3a base64url",
          json_string: "chu\u1ED7i JSON",
          e164: "s\u1ED1 E.164",
          jwt: "JWT",
          template_literal: "\u0111\u1EA7u v\xE0o"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u0110\u1EA7u v\xE0o kh\xF4ng h\u1EE3p l\u1EC7: mong \u0111\u1EE3i ${issue2.expected}, nh\u1EADn \u0111\u01B0\u1EE3c ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\u0110\u1EA7u v\xE0o kh\xF4ng h\u1EE3p l\u1EC7: mong \u0111\u1EE3i ${stringifyPrimitive(issue2.values[0])}`;
              return `T\xF9y ch\u1ECDn kh\xF4ng h\u1EE3p l\u1EC7: mong \u0111\u1EE3i m\u1ED9t trong c\xE1c gi\xE1 tr\u1ECB ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `Qu\xE1 l\u1EDBn: mong \u0111\u1EE3i ${issue2.origin ?? "gi\xE1 tr\u1ECB"} ${sizing.verb} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "ph\u1EA7n t\u1EED"}`;
              return `Qu\xE1 l\u1EDBn: mong \u0111\u1EE3i ${issue2.origin ?? "gi\xE1 tr\u1ECB"} ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `Qu\xE1 nh\u1ECF: mong \u0111\u1EE3i ${issue2.origin} ${sizing.verb} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `Qu\xE1 nh\u1ECF: mong \u0111\u1EE3i ${issue2.origin} ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `Chu\u1ED7i kh\xF4ng h\u1EE3p l\u1EC7: ph\u1EA3i b\u1EAFt \u0111\u1EA7u b\u1EB1ng "${_issue.prefix}"`;
              if (_issue.format === "ends_with")
                return `Chu\u1ED7i kh\xF4ng h\u1EE3p l\u1EC7: ph\u1EA3i k\u1EBFt th\xFAc b\u1EB1ng "${_issue.suffix}"`;
              if (_issue.format === "includes")
                return `Chu\u1ED7i kh\xF4ng h\u1EE3p l\u1EC7: ph\u1EA3i bao g\u1ED3m "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `Chu\u1ED7i kh\xF4ng h\u1EE3p l\u1EC7: ph\u1EA3i kh\u1EDBp v\u1EDBi m\u1EABu ${_issue.pattern}`;
              return `${Nouns[_issue.format] ?? issue2.format} kh\xF4ng h\u1EE3p l\u1EC7`;
            }
            case "not_multiple_of":
              return `S\u1ED1 kh\xF4ng h\u1EE3p l\u1EC7: ph\u1EA3i l\xE0 b\u1ED9i s\u1ED1 c\u1EE7a ${issue2.divisor}`;
            case "unrecognized_keys":
              return `Kh\xF3a kh\xF4ng \u0111\u01B0\u1EE3c nh\u1EADn d\u1EA1ng: ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `Kh\xF3a kh\xF4ng h\u1EE3p l\u1EC7 trong ${issue2.origin}`;
            case "invalid_union":
              return "\u0110\u1EA7u v\xE0o kh\xF4ng h\u1EE3p l\u1EC7";
            case "invalid_element":
              return `Gi\xE1 tr\u1ECB kh\xF4ng h\u1EE3p l\u1EC7 trong ${issue2.origin}`;
            default:
              return `\u0110\u1EA7u v\xE0o kh\xF4ng h\u1EE3p l\u1EC7`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/zh-CN.js
  function zh_CN_default() {
    return {
      localeError: error38()
    };
  }
  var error38;
  var init_zh_CN = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/zh-CN.js"() {
      init_util();
      error38 = () => {
        const Sizable = {
          string: { unit: "\u5B57\u7B26", verb: "\u5305\u542B" },
          file: { unit: "\u5B57\u8282", verb: "\u5305\u542B" },
          array: { unit: "\u9879", verb: "\u5305\u542B" },
          set: { unit: "\u9879", verb: "\u5305\u542B" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "\u975E\u6570\u5B57(NaN)" : "\u6570\u5B57";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "\u6570\u7EC4";
              }
              if (data === null) {
                return "\u7A7A\u503C(null)";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u8F93\u5165",
          email: "\u7535\u5B50\u90AE\u4EF6",
          url: "URL",
          emoji: "\u8868\u60C5\u7B26\u53F7",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO\u65E5\u671F\u65F6\u95F4",
          date: "ISO\u65E5\u671F",
          time: "ISO\u65F6\u95F4",
          duration: "ISO\u65F6\u957F",
          ipv4: "IPv4\u5730\u5740",
          ipv6: "IPv6\u5730\u5740",
          cidrv4: "IPv4\u7F51\u6BB5",
          cidrv6: "IPv6\u7F51\u6BB5",
          base64: "base64\u7F16\u7801\u5B57\u7B26\u4E32",
          base64url: "base64url\u7F16\u7801\u5B57\u7B26\u4E32",
          json_string: "JSON\u5B57\u7B26\u4E32",
          e164: "E.164\u53F7\u7801",
          jwt: "JWT",
          template_literal: "\u8F93\u5165"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u65E0\u6548\u8F93\u5165\uFF1A\u671F\u671B ${issue2.expected}\uFF0C\u5B9E\u9645\u63A5\u6536 ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\u65E0\u6548\u8F93\u5165\uFF1A\u671F\u671B ${stringifyPrimitive(issue2.values[0])}`;
              return `\u65E0\u6548\u9009\u9879\uFF1A\u671F\u671B\u4EE5\u4E0B\u4E4B\u4E00 ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\u6570\u503C\u8FC7\u5927\uFF1A\u671F\u671B ${issue2.origin ?? "\u503C"} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u4E2A\u5143\u7D20"}`;
              return `\u6570\u503C\u8FC7\u5927\uFF1A\u671F\u671B ${issue2.origin ?? "\u503C"} ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u6570\u503C\u8FC7\u5C0F\uFF1A\u671F\u671B ${issue2.origin} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `\u6570\u503C\u8FC7\u5C0F\uFF1A\u671F\u671B ${issue2.origin} ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with")
                return `\u65E0\u6548\u5B57\u7B26\u4E32\uFF1A\u5FC5\u987B\u4EE5 "${_issue.prefix}" \u5F00\u5934`;
              if (_issue.format === "ends_with")
                return `\u65E0\u6548\u5B57\u7B26\u4E32\uFF1A\u5FC5\u987B\u4EE5 "${_issue.suffix}" \u7ED3\u5C3E`;
              if (_issue.format === "includes")
                return `\u65E0\u6548\u5B57\u7B26\u4E32\uFF1A\u5FC5\u987B\u5305\u542B "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `\u65E0\u6548\u5B57\u7B26\u4E32\uFF1A\u5FC5\u987B\u6EE1\u8DB3\u6B63\u5219\u8868\u8FBE\u5F0F ${_issue.pattern}`;
              return `\u65E0\u6548${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `\u65E0\u6548\u6570\u5B57\uFF1A\u5FC5\u987B\u662F ${issue2.divisor} \u7684\u500D\u6570`;
            case "unrecognized_keys":
              return `\u51FA\u73B0\u672A\u77E5\u7684\u952E(key): ${joinValues(issue2.keys, ", ")}`;
            case "invalid_key":
              return `${issue2.origin} \u4E2D\u7684\u952E(key)\u65E0\u6548`;
            case "invalid_union":
              return "\u65E0\u6548\u8F93\u5165";
            case "invalid_element":
              return `${issue2.origin} \u4E2D\u5305\u542B\u65E0\u6548\u503C(value)`;
            default:
              return `\u65E0\u6548\u8F93\u5165`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/zh-TW.js
  function zh_TW_default() {
    return {
      localeError: error39()
    };
  }
  var error39;
  var init_zh_TW = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/zh-TW.js"() {
      init_util();
      error39 = () => {
        const Sizable = {
          string: { unit: "\u5B57\u5143", verb: "\u64C1\u6709" },
          file: { unit: "\u4F4D\u5143\u7D44", verb: "\u64C1\u6709" },
          array: { unit: "\u9805\u76EE", verb: "\u64C1\u6709" },
          set: { unit: "\u9805\u76EE", verb: "\u64C1\u6709" }
        };
        function getSizing(origin) {
          return Sizable[origin] ?? null;
        }
        const parsedType4 = (data) => {
          const t = typeof data;
          switch (t) {
            case "number": {
              return Number.isNaN(data) ? "NaN" : "number";
            }
            case "object": {
              if (Array.isArray(data)) {
                return "array";
              }
              if (data === null) {
                return "null";
              }
              if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
                return data.constructor.name;
              }
            }
          }
          return t;
        };
        const Nouns = {
          regex: "\u8F38\u5165",
          email: "\u90F5\u4EF6\u5730\u5740",
          url: "URL",
          emoji: "emoji",
          uuid: "UUID",
          uuidv4: "UUIDv4",
          uuidv6: "UUIDv6",
          nanoid: "nanoid",
          guid: "GUID",
          cuid: "cuid",
          cuid2: "cuid2",
          ulid: "ULID",
          xid: "XID",
          ksuid: "KSUID",
          datetime: "ISO \u65E5\u671F\u6642\u9593",
          date: "ISO \u65E5\u671F",
          time: "ISO \u6642\u9593",
          duration: "ISO \u671F\u9593",
          ipv4: "IPv4 \u4F4D\u5740",
          ipv6: "IPv6 \u4F4D\u5740",
          cidrv4: "IPv4 \u7BC4\u570D",
          cidrv6: "IPv6 \u7BC4\u570D",
          base64: "base64 \u7DE8\u78BC\u5B57\u4E32",
          base64url: "base64url \u7DE8\u78BC\u5B57\u4E32",
          json_string: "JSON \u5B57\u4E32",
          e164: "E.164 \u6578\u503C",
          jwt: "JWT",
          template_literal: "\u8F38\u5165"
        };
        return (issue2) => {
          switch (issue2.code) {
            case "invalid_type":
              return `\u7121\u6548\u7684\u8F38\u5165\u503C\uFF1A\u9810\u671F\u70BA ${issue2.expected}\uFF0C\u4F46\u6536\u5230 ${parsedType4(issue2.input)}`;
            case "invalid_value":
              if (issue2.values.length === 1)
                return `\u7121\u6548\u7684\u8F38\u5165\u503C\uFF1A\u9810\u671F\u70BA ${stringifyPrimitive(issue2.values[0])}`;
              return `\u7121\u6548\u7684\u9078\u9805\uFF1A\u9810\u671F\u70BA\u4EE5\u4E0B\u5176\u4E2D\u4E4B\u4E00 ${joinValues(issue2.values, "|")}`;
            case "too_big": {
              const adj = issue2.inclusive ? "<=" : "<";
              const sizing = getSizing(issue2.origin);
              if (sizing)
                return `\u6578\u503C\u904E\u5927\uFF1A\u9810\u671F ${issue2.origin ?? "\u503C"} \u61C9\u70BA ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u500B\u5143\u7D20"}`;
              return `\u6578\u503C\u904E\u5927\uFF1A\u9810\u671F ${issue2.origin ?? "\u503C"} \u61C9\u70BA ${adj}${issue2.maximum.toString()}`;
            }
            case "too_small": {
              const adj = issue2.inclusive ? ">=" : ">";
              const sizing = getSizing(issue2.origin);
              if (sizing) {
                return `\u6578\u503C\u904E\u5C0F\uFF1A\u9810\u671F ${issue2.origin} \u61C9\u70BA ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
              }
              return `\u6578\u503C\u904E\u5C0F\uFF1A\u9810\u671F ${issue2.origin} \u61C9\u70BA ${adj}${issue2.minimum.toString()}`;
            }
            case "invalid_format": {
              const _issue = issue2;
              if (_issue.format === "starts_with") {
                return `\u7121\u6548\u7684\u5B57\u4E32\uFF1A\u5FC5\u9808\u4EE5 "${_issue.prefix}" \u958B\u982D`;
              }
              if (_issue.format === "ends_with")
                return `\u7121\u6548\u7684\u5B57\u4E32\uFF1A\u5FC5\u9808\u4EE5 "${_issue.suffix}" \u7D50\u5C3E`;
              if (_issue.format === "includes")
                return `\u7121\u6548\u7684\u5B57\u4E32\uFF1A\u5FC5\u9808\u5305\u542B "${_issue.includes}"`;
              if (_issue.format === "regex")
                return `\u7121\u6548\u7684\u5B57\u4E32\uFF1A\u5FC5\u9808\u7B26\u5408\u683C\u5F0F ${_issue.pattern}`;
              return `\u7121\u6548\u7684 ${Nouns[_issue.format] ?? issue2.format}`;
            }
            case "not_multiple_of":
              return `\u7121\u6548\u7684\u6578\u5B57\uFF1A\u5FC5\u9808\u70BA ${issue2.divisor} \u7684\u500D\u6578`;
            case "unrecognized_keys":
              return `\u7121\u6CD5\u8B58\u5225\u7684\u9375\u503C${issue2.keys.length > 1 ? "\u5011" : ""}\uFF1A${joinValues(issue2.keys, "\u3001")}`;
            case "invalid_key":
              return `${issue2.origin} \u4E2D\u6709\u7121\u6548\u7684\u9375\u503C`;
            case "invalid_union":
              return "\u7121\u6548\u7684\u8F38\u5165\u503C";
            case "invalid_element":
              return `${issue2.origin} \u4E2D\u6709\u7121\u6548\u7684\u503C`;
            default:
              return `\u7121\u6548\u7684\u8F38\u5165\u503C`;
          }
        };
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/index.js
  var locales_exports = {};
  __export(locales_exports, {
    ar: () => ar_default,
    az: () => az_default,
    be: () => be_default,
    ca: () => ca_default,
    cs: () => cs_default,
    de: () => de_default,
    en: () => en_default,
    eo: () => eo_default,
    es: () => es_default,
    fa: () => fa_default,
    fi: () => fi_default,
    fr: () => fr_default,
    frCA: () => fr_CA_default,
    he: () => he_default,
    hu: () => hu_default,
    id: () => id_default,
    it: () => it_default,
    ja: () => ja_default,
    kh: () => kh_default,
    ko: () => ko_default,
    mk: () => mk_default,
    ms: () => ms_default,
    nl: () => nl_default,
    no: () => no_default,
    ota: () => ota_default,
    pl: () => pl_default,
    ps: () => ps_default,
    pt: () => pt_default,
    ru: () => ru_default,
    sl: () => sl_default,
    sv: () => sv_default,
    ta: () => ta_default,
    th: () => th_default,
    tr: () => tr_default,
    ua: () => ua_default,
    ur: () => ur_default,
    vi: () => vi_default,
    zhCN: () => zh_CN_default,
    zhTW: () => zh_TW_default
  });
  var init_locales = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/locales/index.js"() {
      init_ar();
      init_az();
      init_be();
      init_ca();
      init_cs();
      init_de();
      init_en();
      init_eo();
      init_es();
      init_fa();
      init_fi();
      init_fr();
      init_fr_CA();
      init_he();
      init_hu();
      init_id();
      init_it();
      init_ja();
      init_kh();
      init_ko();
      init_mk();
      init_ms();
      init_nl();
      init_no();
      init_ota();
      init_ps();
      init_pl();
      init_pt();
      init_ru();
      init_sl();
      init_sv();
      init_ta();
      init_th();
      init_tr();
      init_ua();
      init_ur();
      init_vi();
      init_zh_CN();
      init_zh_TW();
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/registries.js
  function registry() {
    return new $ZodRegistry();
  }
  var $output, $input, $ZodRegistry, globalRegistry;
  var init_registries = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/registries.js"() {
      $output = /* @__PURE__ */ Symbol("ZodOutput");
      $input = /* @__PURE__ */ Symbol("ZodInput");
      $ZodRegistry = class {
        constructor() {
          this._map = /* @__PURE__ */ new Map();
          this._idmap = /* @__PURE__ */ new Map();
        }
        add(schema, ..._meta) {
          const meta = _meta[0];
          this._map.set(schema, meta);
          if (meta && typeof meta === "object" && "id" in meta) {
            if (this._idmap.has(meta.id)) {
              throw new Error(`ID ${meta.id} already exists in the registry`);
            }
            this._idmap.set(meta.id, schema);
          }
          return this;
        }
        clear() {
          this._map = /* @__PURE__ */ new Map();
          this._idmap = /* @__PURE__ */ new Map();
          return this;
        }
        remove(schema) {
          const meta = this._map.get(schema);
          if (meta && typeof meta === "object" && "id" in meta) {
            this._idmap.delete(meta.id);
          }
          this._map.delete(schema);
          return this;
        }
        get(schema) {
          const p = schema._zod.parent;
          if (p) {
            const pm = { ...this.get(p) ?? {} };
            delete pm.id;
            return { ...pm, ...this._map.get(schema) };
          }
          return this._map.get(schema);
        }
        has(schema) {
          return this._map.has(schema);
        }
      };
      globalRegistry = /* @__PURE__ */ registry();
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/api.js
  function _string(Class2, params) {
    return new Class2({
      type: "string",
      ...normalizeParams(params)
    });
  }
  function _coercedString(Class2, params) {
    return new Class2({
      type: "string",
      coerce: true,
      ...normalizeParams(params)
    });
  }
  function _email(Class2, params) {
    return new Class2({
      type: "string",
      format: "email",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _guid(Class2, params) {
    return new Class2({
      type: "string",
      format: "guid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _uuid(Class2, params) {
    return new Class2({
      type: "string",
      format: "uuid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _uuidv4(Class2, params) {
    return new Class2({
      type: "string",
      format: "uuid",
      check: "string_format",
      abort: false,
      version: "v4",
      ...normalizeParams(params)
    });
  }
  function _uuidv6(Class2, params) {
    return new Class2({
      type: "string",
      format: "uuid",
      check: "string_format",
      abort: false,
      version: "v6",
      ...normalizeParams(params)
    });
  }
  function _uuidv7(Class2, params) {
    return new Class2({
      type: "string",
      format: "uuid",
      check: "string_format",
      abort: false,
      version: "v7",
      ...normalizeParams(params)
    });
  }
  function _url(Class2, params) {
    return new Class2({
      type: "string",
      format: "url",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _emoji2(Class2, params) {
    return new Class2({
      type: "string",
      format: "emoji",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _nanoid(Class2, params) {
    return new Class2({
      type: "string",
      format: "nanoid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _cuid(Class2, params) {
    return new Class2({
      type: "string",
      format: "cuid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _cuid2(Class2, params) {
    return new Class2({
      type: "string",
      format: "cuid2",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _ulid(Class2, params) {
    return new Class2({
      type: "string",
      format: "ulid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _xid(Class2, params) {
    return new Class2({
      type: "string",
      format: "xid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _ksuid(Class2, params) {
    return new Class2({
      type: "string",
      format: "ksuid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _ipv4(Class2, params) {
    return new Class2({
      type: "string",
      format: "ipv4",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _ipv6(Class2, params) {
    return new Class2({
      type: "string",
      format: "ipv6",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _cidrv4(Class2, params) {
    return new Class2({
      type: "string",
      format: "cidrv4",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _cidrv6(Class2, params) {
    return new Class2({
      type: "string",
      format: "cidrv6",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _base64(Class2, params) {
    return new Class2({
      type: "string",
      format: "base64",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _base64url(Class2, params) {
    return new Class2({
      type: "string",
      format: "base64url",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _e164(Class2, params) {
    return new Class2({
      type: "string",
      format: "e164",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _jwt(Class2, params) {
    return new Class2({
      type: "string",
      format: "jwt",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  function _isoDateTime(Class2, params) {
    return new Class2({
      type: "string",
      format: "datetime",
      check: "string_format",
      offset: false,
      local: false,
      precision: null,
      ...normalizeParams(params)
    });
  }
  function _isoDate(Class2, params) {
    return new Class2({
      type: "string",
      format: "date",
      check: "string_format",
      ...normalizeParams(params)
    });
  }
  function _isoTime(Class2, params) {
    return new Class2({
      type: "string",
      format: "time",
      check: "string_format",
      precision: null,
      ...normalizeParams(params)
    });
  }
  function _isoDuration(Class2, params) {
    return new Class2({
      type: "string",
      format: "duration",
      check: "string_format",
      ...normalizeParams(params)
    });
  }
  function _number(Class2, params) {
    return new Class2({
      type: "number",
      checks: [],
      ...normalizeParams(params)
    });
  }
  function _coercedNumber(Class2, params) {
    return new Class2({
      type: "number",
      coerce: true,
      checks: [],
      ...normalizeParams(params)
    });
  }
  function _int(Class2, params) {
    return new Class2({
      type: "number",
      check: "number_format",
      abort: false,
      format: "safeint",
      ...normalizeParams(params)
    });
  }
  function _float32(Class2, params) {
    return new Class2({
      type: "number",
      check: "number_format",
      abort: false,
      format: "float32",
      ...normalizeParams(params)
    });
  }
  function _float64(Class2, params) {
    return new Class2({
      type: "number",
      check: "number_format",
      abort: false,
      format: "float64",
      ...normalizeParams(params)
    });
  }
  function _int32(Class2, params) {
    return new Class2({
      type: "number",
      check: "number_format",
      abort: false,
      format: "int32",
      ...normalizeParams(params)
    });
  }
  function _uint32(Class2, params) {
    return new Class2({
      type: "number",
      check: "number_format",
      abort: false,
      format: "uint32",
      ...normalizeParams(params)
    });
  }
  function _boolean(Class2, params) {
    return new Class2({
      type: "boolean",
      ...normalizeParams(params)
    });
  }
  function _coercedBoolean(Class2, params) {
    return new Class2({
      type: "boolean",
      coerce: true,
      ...normalizeParams(params)
    });
  }
  function _bigint(Class2, params) {
    return new Class2({
      type: "bigint",
      ...normalizeParams(params)
    });
  }
  function _coercedBigint(Class2, params) {
    return new Class2({
      type: "bigint",
      coerce: true,
      ...normalizeParams(params)
    });
  }
  function _int64(Class2, params) {
    return new Class2({
      type: "bigint",
      check: "bigint_format",
      abort: false,
      format: "int64",
      ...normalizeParams(params)
    });
  }
  function _uint64(Class2, params) {
    return new Class2({
      type: "bigint",
      check: "bigint_format",
      abort: false,
      format: "uint64",
      ...normalizeParams(params)
    });
  }
  function _symbol(Class2, params) {
    return new Class2({
      type: "symbol",
      ...normalizeParams(params)
    });
  }
  function _undefined2(Class2, params) {
    return new Class2({
      type: "undefined",
      ...normalizeParams(params)
    });
  }
  function _null2(Class2, params) {
    return new Class2({
      type: "null",
      ...normalizeParams(params)
    });
  }
  function _any(Class2) {
    return new Class2({
      type: "any"
    });
  }
  function _unknown(Class2) {
    return new Class2({
      type: "unknown"
    });
  }
  function _never(Class2, params) {
    return new Class2({
      type: "never",
      ...normalizeParams(params)
    });
  }
  function _void(Class2, params) {
    return new Class2({
      type: "void",
      ...normalizeParams(params)
    });
  }
  function _date(Class2, params) {
    return new Class2({
      type: "date",
      ...normalizeParams(params)
    });
  }
  function _coercedDate(Class2, params) {
    return new Class2({
      type: "date",
      coerce: true,
      ...normalizeParams(params)
    });
  }
  function _nan(Class2, params) {
    return new Class2({
      type: "nan",
      ...normalizeParams(params)
    });
  }
  function _lt(value, params) {
    return new $ZodCheckLessThan({
      check: "less_than",
      ...normalizeParams(params),
      value,
      inclusive: false
    });
  }
  function _lte(value, params) {
    return new $ZodCheckLessThan({
      check: "less_than",
      ...normalizeParams(params),
      value,
      inclusive: true
    });
  }
  function _gt(value, params) {
    return new $ZodCheckGreaterThan({
      check: "greater_than",
      ...normalizeParams(params),
      value,
      inclusive: false
    });
  }
  function _gte(value, params) {
    return new $ZodCheckGreaterThan({
      check: "greater_than",
      ...normalizeParams(params),
      value,
      inclusive: true
    });
  }
  function _positive(params) {
    return _gt(0, params);
  }
  function _negative(params) {
    return _lt(0, params);
  }
  function _nonpositive(params) {
    return _lte(0, params);
  }
  function _nonnegative(params) {
    return _gte(0, params);
  }
  function _multipleOf(value, params) {
    return new $ZodCheckMultipleOf({
      check: "multiple_of",
      ...normalizeParams(params),
      value
    });
  }
  function _maxSize(maximum, params) {
    return new $ZodCheckMaxSize({
      check: "max_size",
      ...normalizeParams(params),
      maximum
    });
  }
  function _minSize(minimum, params) {
    return new $ZodCheckMinSize({
      check: "min_size",
      ...normalizeParams(params),
      minimum
    });
  }
  function _size(size, params) {
    return new $ZodCheckSizeEquals({
      check: "size_equals",
      ...normalizeParams(params),
      size
    });
  }
  function _maxLength(maximum, params) {
    const ch = new $ZodCheckMaxLength({
      check: "max_length",
      ...normalizeParams(params),
      maximum
    });
    return ch;
  }
  function _minLength(minimum, params) {
    return new $ZodCheckMinLength({
      check: "min_length",
      ...normalizeParams(params),
      minimum
    });
  }
  function _length(length, params) {
    return new $ZodCheckLengthEquals({
      check: "length_equals",
      ...normalizeParams(params),
      length
    });
  }
  function _regex(pattern, params) {
    return new $ZodCheckRegex({
      check: "string_format",
      format: "regex",
      ...normalizeParams(params),
      pattern
    });
  }
  function _lowercase(params) {
    return new $ZodCheckLowerCase({
      check: "string_format",
      format: "lowercase",
      ...normalizeParams(params)
    });
  }
  function _uppercase(params) {
    return new $ZodCheckUpperCase({
      check: "string_format",
      format: "uppercase",
      ...normalizeParams(params)
    });
  }
  function _includes(includes, params) {
    return new $ZodCheckIncludes({
      check: "string_format",
      format: "includes",
      ...normalizeParams(params),
      includes
    });
  }
  function _startsWith(prefix, params) {
    return new $ZodCheckStartsWith({
      check: "string_format",
      format: "starts_with",
      ...normalizeParams(params),
      prefix
    });
  }
  function _endsWith(suffix, params) {
    return new $ZodCheckEndsWith({
      check: "string_format",
      format: "ends_with",
      ...normalizeParams(params),
      suffix
    });
  }
  function _property(property, schema, params) {
    return new $ZodCheckProperty({
      check: "property",
      property,
      schema,
      ...normalizeParams(params)
    });
  }
  function _mime(types, params) {
    return new $ZodCheckMimeType({
      check: "mime_type",
      mime: types,
      ...normalizeParams(params)
    });
  }
  function _overwrite(tx) {
    return new $ZodCheckOverwrite({
      check: "overwrite",
      tx
    });
  }
  function _normalize(form) {
    return _overwrite((input) => input.normalize(form));
  }
  function _trim() {
    return _overwrite((input) => input.trim());
  }
  function _toLowerCase() {
    return _overwrite((input) => input.toLowerCase());
  }
  function _toUpperCase() {
    return _overwrite((input) => input.toUpperCase());
  }
  function _array(Class2, element, params) {
    return new Class2({
      type: "array",
      element,
      // get element() {
      //   return element;
      // },
      ...normalizeParams(params)
    });
  }
  function _union(Class2, options, params) {
    return new Class2({
      type: "union",
      options,
      ...normalizeParams(params)
    });
  }
  function _discriminatedUnion(Class2, discriminator, options, params) {
    return new Class2({
      type: "union",
      options,
      discriminator,
      ...normalizeParams(params)
    });
  }
  function _intersection(Class2, left, right) {
    return new Class2({
      type: "intersection",
      left,
      right
    });
  }
  function _tuple(Class2, items, _paramsOrRest, _params) {
    const hasRest = _paramsOrRest instanceof $ZodType;
    const params = hasRest ? _params : _paramsOrRest;
    const rest = hasRest ? _paramsOrRest : null;
    return new Class2({
      type: "tuple",
      items,
      rest,
      ...normalizeParams(params)
    });
  }
  function _record(Class2, keyType, valueType, params) {
    return new Class2({
      type: "record",
      keyType,
      valueType,
      ...normalizeParams(params)
    });
  }
  function _map(Class2, keyType, valueType, params) {
    return new Class2({
      type: "map",
      keyType,
      valueType,
      ...normalizeParams(params)
    });
  }
  function _set(Class2, valueType, params) {
    return new Class2({
      type: "set",
      valueType,
      ...normalizeParams(params)
    });
  }
  function _enum(Class2, values, params) {
    const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
    return new Class2({
      type: "enum",
      entries,
      ...normalizeParams(params)
    });
  }
  function _nativeEnum(Class2, entries, params) {
    return new Class2({
      type: "enum",
      entries,
      ...normalizeParams(params)
    });
  }
  function _literal(Class2, value, params) {
    return new Class2({
      type: "literal",
      values: Array.isArray(value) ? value : [value],
      ...normalizeParams(params)
    });
  }
  function _file(Class2, params) {
    return new Class2({
      type: "file",
      ...normalizeParams(params)
    });
  }
  function _transform(Class2, fn) {
    return new Class2({
      type: "transform",
      transform: fn
    });
  }
  function _optional(Class2, innerType) {
    return new Class2({
      type: "optional",
      innerType
    });
  }
  function _nullable(Class2, innerType) {
    return new Class2({
      type: "nullable",
      innerType
    });
  }
  function _default(Class2, innerType, defaultValue) {
    return new Class2({
      type: "default",
      innerType,
      get defaultValue() {
        return typeof defaultValue === "function" ? defaultValue() : defaultValue;
      }
    });
  }
  function _nonoptional(Class2, innerType, params) {
    return new Class2({
      type: "nonoptional",
      innerType,
      ...normalizeParams(params)
    });
  }
  function _success(Class2, innerType) {
    return new Class2({
      type: "success",
      innerType
    });
  }
  function _catch(Class2, innerType, catchValue) {
    return new Class2({
      type: "catch",
      innerType,
      catchValue: typeof catchValue === "function" ? catchValue : () => catchValue
    });
  }
  function _pipe(Class2, in_, out) {
    return new Class2({
      type: "pipe",
      in: in_,
      out
    });
  }
  function _readonly(Class2, innerType) {
    return new Class2({
      type: "readonly",
      innerType
    });
  }
  function _templateLiteral(Class2, parts, params) {
    return new Class2({
      type: "template_literal",
      parts,
      ...normalizeParams(params)
    });
  }
  function _lazy(Class2, getter) {
    return new Class2({
      type: "lazy",
      getter
    });
  }
  function _promise(Class2, innerType) {
    return new Class2({
      type: "promise",
      innerType
    });
  }
  function _custom(Class2, fn, _params) {
    const norm = normalizeParams(_params);
    norm.abort ?? (norm.abort = true);
    const schema = new Class2({
      type: "custom",
      check: "custom",
      fn,
      ...norm
    });
    return schema;
  }
  function _refine(Class2, fn, _params) {
    const schema = new Class2({
      type: "custom",
      check: "custom",
      fn,
      ...normalizeParams(_params)
    });
    return schema;
  }
  function _stringbool(Classes, _params) {
    const params = normalizeParams(_params);
    let truthyArray = params.truthy ?? ["true", "1", "yes", "on", "y", "enabled"];
    let falsyArray = params.falsy ?? ["false", "0", "no", "off", "n", "disabled"];
    if (params.case !== "sensitive") {
      truthyArray = truthyArray.map((v) => typeof v === "string" ? v.toLowerCase() : v);
      falsyArray = falsyArray.map((v) => typeof v === "string" ? v.toLowerCase() : v);
    }
    const truthySet = new Set(truthyArray);
    const falsySet = new Set(falsyArray);
    const _Pipe = Classes.Pipe ?? $ZodPipe;
    const _Boolean = Classes.Boolean ?? $ZodBoolean;
    const _String = Classes.String ?? $ZodString;
    const _Transform = Classes.Transform ?? $ZodTransform;
    const tx = new _Transform({
      type: "transform",
      transform: (input, payload) => {
        let data = input;
        if (params.case !== "sensitive")
          data = data.toLowerCase();
        if (truthySet.has(data)) {
          return true;
        } else if (falsySet.has(data)) {
          return false;
        } else {
          payload.issues.push({
            code: "invalid_value",
            expected: "stringbool",
            values: [...truthySet, ...falsySet],
            input: payload.value,
            inst: tx
          });
          return {};
        }
      },
      error: params.error
    });
    const innerPipe = new _Pipe({
      type: "pipe",
      in: new _String({ type: "string", error: params.error }),
      out: tx,
      error: params.error
    });
    const outerPipe = new _Pipe({
      type: "pipe",
      in: innerPipe,
      out: new _Boolean({
        type: "boolean",
        error: params.error
      }),
      error: params.error
    });
    return outerPipe;
  }
  function _stringFormat(Class2, format, fnOrRegex, _params = {}) {
    const params = normalizeParams(_params);
    const def = {
      ...normalizeParams(_params),
      check: "string_format",
      type: "string",
      format,
      fn: typeof fnOrRegex === "function" ? fnOrRegex : (val) => fnOrRegex.test(val),
      ...params
    };
    if (fnOrRegex instanceof RegExp) {
      def.pattern = fnOrRegex;
    }
    const inst = new Class2(def);
    return inst;
  }
  var TimePrecision;
  var init_api = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/api.js"() {
      init_checks();
      init_schemas();
      init_util();
      TimePrecision = {
        Any: null,
        Minute: -1,
        Second: 0,
        Millisecond: 3,
        Microsecond: 6
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/function.js
  function _function(params) {
    return new $ZodFunction({
      type: "function",
      input: Array.isArray(params?.input) ? _tuple($ZodTuple, params?.input) : params?.input ?? _array($ZodArray, _unknown($ZodUnknown)),
      output: params?.output ?? _unknown($ZodUnknown)
    });
  }
  var $ZodFunction;
  var init_function = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/function.js"() {
      init_api();
      init_parse();
      init_schemas();
      init_schemas();
      $ZodFunction = class {
        constructor(def) {
          this._def = def;
          this.def = def;
        }
        implement(func) {
          if (typeof func !== "function") {
            throw new Error("implement() must be called with a function");
          }
          const impl = ((...args) => {
            const parsedArgs = this._def.input ? parse(this._def.input, args, void 0, { callee: impl }) : args;
            if (!Array.isArray(parsedArgs)) {
              throw new Error("Invalid arguments schema: not an array or tuple schema.");
            }
            const output = func(...parsedArgs);
            return this._def.output ? parse(this._def.output, output, void 0, { callee: impl }) : output;
          });
          return impl;
        }
        implementAsync(func) {
          if (typeof func !== "function") {
            throw new Error("implement() must be called with a function");
          }
          const impl = (async (...args) => {
            const parsedArgs = this._def.input ? await parseAsync(this._def.input, args, void 0, { callee: impl }) : args;
            if (!Array.isArray(parsedArgs)) {
              throw new Error("Invalid arguments schema: not an array or tuple schema.");
            }
            const output = await func(...parsedArgs);
            return this._def.output ? parseAsync(this._def.output, output, void 0, { callee: impl }) : output;
          });
          return impl;
        }
        input(...args) {
          const F = this.constructor;
          if (Array.isArray(args[0])) {
            return new F({
              type: "function",
              input: new $ZodTuple({
                type: "tuple",
                items: args[0],
                rest: args[1]
              }),
              output: this._def.output
            });
          }
          return new F({
            type: "function",
            input: args[0],
            output: this._def.output
          });
        }
        output(output) {
          const F = this.constructor;
          return new F({
            type: "function",
            input: this._def.input,
            output
          });
        }
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/to-json-schema.js
  function toJSONSchema(input, _params) {
    if (input instanceof $ZodRegistry) {
      const gen2 = new JSONSchemaGenerator(_params);
      const defs = {};
      for (const entry of input._idmap.entries()) {
        const [_, schema] = entry;
        gen2.process(schema);
      }
      const schemas = {};
      const external = {
        registry: input,
        uri: _params?.uri,
        defs
      };
      for (const entry of input._idmap.entries()) {
        const [key, schema] = entry;
        schemas[key] = gen2.emit(schema, {
          ..._params,
          external
        });
      }
      if (Object.keys(defs).length > 0) {
        const defsSegment = gen2.target === "draft-2020-12" ? "$defs" : "definitions";
        schemas.__shared = {
          [defsSegment]: defs
        };
      }
      return { schemas };
    }
    const gen = new JSONSchemaGenerator(_params);
    gen.process(input);
    return gen.emit(input, _params);
  }
  function isTransforming(_schema, _ctx) {
    const ctx = _ctx ?? { seen: /* @__PURE__ */ new Set() };
    if (ctx.seen.has(_schema))
      return false;
    ctx.seen.add(_schema);
    const schema = _schema;
    const def = schema._zod.def;
    switch (def.type) {
      case "string":
      case "number":
      case "bigint":
      case "boolean":
      case "date":
      case "symbol":
      case "undefined":
      case "null":
      case "any":
      case "unknown":
      case "never":
      case "void":
      case "literal":
      case "enum":
      case "nan":
      case "file":
      case "template_literal":
        return false;
      case "array": {
        return isTransforming(def.element, ctx);
      }
      case "object": {
        for (const key in def.shape) {
          if (isTransforming(def.shape[key], ctx))
            return true;
        }
        return false;
      }
      case "union": {
        for (const option of def.options) {
          if (isTransforming(option, ctx))
            return true;
        }
        return false;
      }
      case "intersection": {
        return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
      }
      case "tuple": {
        for (const item of def.items) {
          if (isTransforming(item, ctx))
            return true;
        }
        if (def.rest && isTransforming(def.rest, ctx))
          return true;
        return false;
      }
      case "record": {
        return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
      }
      case "map": {
        return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
      }
      case "set": {
        return isTransforming(def.valueType, ctx);
      }
      // inner types
      case "promise":
      case "optional":
      case "nonoptional":
      case "nullable":
      case "readonly":
        return isTransforming(def.innerType, ctx);
      case "lazy":
        return isTransforming(def.getter(), ctx);
      case "default": {
        return isTransforming(def.innerType, ctx);
      }
      case "prefault": {
        return isTransforming(def.innerType, ctx);
      }
      case "custom": {
        return false;
      }
      case "transform": {
        return true;
      }
      case "pipe": {
        return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
      }
      case "success": {
        return false;
      }
      case "catch": {
        return false;
      }
      default:
        def;
    }
    throw new Error(`Unknown schema type: ${def.type}`);
  }
  var JSONSchemaGenerator;
  var init_to_json_schema = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/to-json-schema.js"() {
      init_registries();
      init_util();
      JSONSchemaGenerator = class {
        constructor(params) {
          this.counter = 0;
          this.metadataRegistry = params?.metadata ?? globalRegistry;
          this.target = params?.target ?? "draft-2020-12";
          this.unrepresentable = params?.unrepresentable ?? "throw";
          this.override = params?.override ?? (() => {
          });
          this.io = params?.io ?? "output";
          this.seen = /* @__PURE__ */ new Map();
        }
        process(schema, _params = { path: [], schemaPath: [] }) {
          var _a;
          const def = schema._zod.def;
          const formatMap = {
            guid: "uuid",
            url: "uri",
            datetime: "date-time",
            json_string: "json-string",
            regex: ""
            // do not set
          };
          const seen = this.seen.get(schema);
          if (seen) {
            seen.count++;
            const isCycle = _params.schemaPath.includes(schema);
            if (isCycle) {
              seen.cycle = _params.path;
            }
            return seen.schema;
          }
          const result2 = { schema: {}, count: 1, cycle: void 0, path: _params.path };
          this.seen.set(schema, result2);
          const overrideSchema = schema._zod.toJSONSchema?.();
          if (overrideSchema) {
            result2.schema = overrideSchema;
          } else {
            const params = {
              ..._params,
              schemaPath: [..._params.schemaPath, schema],
              path: _params.path
            };
            const parent = schema._zod.parent;
            if (parent) {
              result2.ref = parent;
              this.process(parent, params);
              this.seen.get(parent).isParent = true;
            } else {
              const _json = result2.schema;
              switch (def.type) {
                case "string": {
                  const json2 = _json;
                  json2.type = "string";
                  const { minimum, maximum, format, patterns, contentEncoding } = schema._zod.bag;
                  if (typeof minimum === "number")
                    json2.minLength = minimum;
                  if (typeof maximum === "number")
                    json2.maxLength = maximum;
                  if (format) {
                    json2.format = formatMap[format] ?? format;
                    if (json2.format === "")
                      delete json2.format;
                  }
                  if (contentEncoding)
                    json2.contentEncoding = contentEncoding;
                  if (patterns && patterns.size > 0) {
                    const regexes = [...patterns];
                    if (regexes.length === 1)
                      json2.pattern = regexes[0].source;
                    else if (regexes.length > 1) {
                      result2.schema.allOf = [
                        ...regexes.map((regex) => ({
                          ...this.target === "draft-7" ? { type: "string" } : {},
                          pattern: regex.source
                        }))
                      ];
                    }
                  }
                  break;
                }
                case "number": {
                  const json2 = _json;
                  const { minimum, maximum, format, multipleOf, exclusiveMaximum, exclusiveMinimum } = schema._zod.bag;
                  if (typeof format === "string" && format.includes("int"))
                    json2.type = "integer";
                  else
                    json2.type = "number";
                  if (typeof exclusiveMinimum === "number")
                    json2.exclusiveMinimum = exclusiveMinimum;
                  if (typeof minimum === "number") {
                    json2.minimum = minimum;
                    if (typeof exclusiveMinimum === "number") {
                      if (exclusiveMinimum >= minimum)
                        delete json2.minimum;
                      else
                        delete json2.exclusiveMinimum;
                    }
                  }
                  if (typeof exclusiveMaximum === "number")
                    json2.exclusiveMaximum = exclusiveMaximum;
                  if (typeof maximum === "number") {
                    json2.maximum = maximum;
                    if (typeof exclusiveMaximum === "number") {
                      if (exclusiveMaximum <= maximum)
                        delete json2.maximum;
                      else
                        delete json2.exclusiveMaximum;
                    }
                  }
                  if (typeof multipleOf === "number")
                    json2.multipleOf = multipleOf;
                  break;
                }
                case "boolean": {
                  const json2 = _json;
                  json2.type = "boolean";
                  break;
                }
                case "bigint": {
                  if (this.unrepresentable === "throw") {
                    throw new Error("BigInt cannot be represented in JSON Schema");
                  }
                  break;
                }
                case "symbol": {
                  if (this.unrepresentable === "throw") {
                    throw new Error("Symbols cannot be represented in JSON Schema");
                  }
                  break;
                }
                case "null": {
                  _json.type = "null";
                  break;
                }
                case "any": {
                  break;
                }
                case "unknown": {
                  break;
                }
                case "undefined": {
                  if (this.unrepresentable === "throw") {
                    throw new Error("Undefined cannot be represented in JSON Schema");
                  }
                  break;
                }
                case "void": {
                  if (this.unrepresentable === "throw") {
                    throw new Error("Void cannot be represented in JSON Schema");
                  }
                  break;
                }
                case "never": {
                  _json.not = {};
                  break;
                }
                case "date": {
                  if (this.unrepresentable === "throw") {
                    throw new Error("Date cannot be represented in JSON Schema");
                  }
                  break;
                }
                case "array": {
                  const json2 = _json;
                  const { minimum, maximum } = schema._zod.bag;
                  if (typeof minimum === "number")
                    json2.minItems = minimum;
                  if (typeof maximum === "number")
                    json2.maxItems = maximum;
                  json2.type = "array";
                  json2.items = this.process(def.element, { ...params, path: [...params.path, "items"] });
                  break;
                }
                case "object": {
                  const json2 = _json;
                  json2.type = "object";
                  json2.properties = {};
                  const shape = def.shape;
                  for (const key in shape) {
                    json2.properties[key] = this.process(shape[key], {
                      ...params,
                      path: [...params.path, "properties", key]
                    });
                  }
                  const allKeys = new Set(Object.keys(shape));
                  const requiredKeys = new Set([...allKeys].filter((key) => {
                    const v = def.shape[key]._zod;
                    if (this.io === "input") {
                      return v.optin === void 0;
                    } else {
                      return v.optout === void 0;
                    }
                  }));
                  if (requiredKeys.size > 0) {
                    json2.required = Array.from(requiredKeys);
                  }
                  if (def.catchall?._zod.def.type === "never") {
                    json2.additionalProperties = false;
                  } else if (!def.catchall) {
                    if (this.io === "output")
                      json2.additionalProperties = false;
                  } else if (def.catchall) {
                    json2.additionalProperties = this.process(def.catchall, {
                      ...params,
                      path: [...params.path, "additionalProperties"]
                    });
                  }
                  break;
                }
                case "union": {
                  const json2 = _json;
                  json2.anyOf = def.options.map((x, i) => this.process(x, {
                    ...params,
                    path: [...params.path, "anyOf", i]
                  }));
                  break;
                }
                case "intersection": {
                  const json2 = _json;
                  const a = this.process(def.left, {
                    ...params,
                    path: [...params.path, "allOf", 0]
                  });
                  const b = this.process(def.right, {
                    ...params,
                    path: [...params.path, "allOf", 1]
                  });
                  const isSimpleIntersection = (val) => "allOf" in val && Object.keys(val).length === 1;
                  const allOf = [
                    ...isSimpleIntersection(a) ? a.allOf : [a],
                    ...isSimpleIntersection(b) ? b.allOf : [b]
                  ];
                  json2.allOf = allOf;
                  break;
                }
                case "tuple": {
                  const json2 = _json;
                  json2.type = "array";
                  const prefixItems = def.items.map((x, i) => this.process(x, { ...params, path: [...params.path, "prefixItems", i] }));
                  if (this.target === "draft-2020-12") {
                    json2.prefixItems = prefixItems;
                  } else {
                    json2.items = prefixItems;
                  }
                  if (def.rest) {
                    const rest = this.process(def.rest, {
                      ...params,
                      path: [...params.path, "items"]
                    });
                    if (this.target === "draft-2020-12") {
                      json2.items = rest;
                    } else {
                      json2.additionalItems = rest;
                    }
                  }
                  if (def.rest) {
                    json2.items = this.process(def.rest, {
                      ...params,
                      path: [...params.path, "items"]
                    });
                  }
                  const { minimum, maximum } = schema._zod.bag;
                  if (typeof minimum === "number")
                    json2.minItems = minimum;
                  if (typeof maximum === "number")
                    json2.maxItems = maximum;
                  break;
                }
                case "record": {
                  const json2 = _json;
                  json2.type = "object";
                  json2.propertyNames = this.process(def.keyType, { ...params, path: [...params.path, "propertyNames"] });
                  json2.additionalProperties = this.process(def.valueType, {
                    ...params,
                    path: [...params.path, "additionalProperties"]
                  });
                  break;
                }
                case "map": {
                  if (this.unrepresentable === "throw") {
                    throw new Error("Map cannot be represented in JSON Schema");
                  }
                  break;
                }
                case "set": {
                  if (this.unrepresentable === "throw") {
                    throw new Error("Set cannot be represented in JSON Schema");
                  }
                  break;
                }
                case "enum": {
                  const json2 = _json;
                  const values = getEnumValues(def.entries);
                  if (values.every((v) => typeof v === "number"))
                    json2.type = "number";
                  if (values.every((v) => typeof v === "string"))
                    json2.type = "string";
                  json2.enum = values;
                  break;
                }
                case "literal": {
                  const json2 = _json;
                  const vals = [];
                  for (const val of def.values) {
                    if (val === void 0) {
                      if (this.unrepresentable === "throw") {
                        throw new Error("Literal `undefined` cannot be represented in JSON Schema");
                      } else {
                      }
                    } else if (typeof val === "bigint") {
                      if (this.unrepresentable === "throw") {
                        throw new Error("BigInt literals cannot be represented in JSON Schema");
                      } else {
                        vals.push(Number(val));
                      }
                    } else {
                      vals.push(val);
                    }
                  }
                  if (vals.length === 0) {
                  } else if (vals.length === 1) {
                    const val = vals[0];
                    json2.type = val === null ? "null" : typeof val;
                    json2.const = val;
                  } else {
                    if (vals.every((v) => typeof v === "number"))
                      json2.type = "number";
                    if (vals.every((v) => typeof v === "string"))
                      json2.type = "string";
                    if (vals.every((v) => typeof v === "boolean"))
                      json2.type = "string";
                    if (vals.every((v) => v === null))
                      json2.type = "null";
                    json2.enum = vals;
                  }
                  break;
                }
                case "file": {
                  const json2 = _json;
                  const file2 = {
                    type: "string",
                    format: "binary",
                    contentEncoding: "binary"
                  };
                  const { minimum, maximum, mime } = schema._zod.bag;
                  if (minimum !== void 0)
                    file2.minLength = minimum;
                  if (maximum !== void 0)
                    file2.maxLength = maximum;
                  if (mime) {
                    if (mime.length === 1) {
                      file2.contentMediaType = mime[0];
                      Object.assign(json2, file2);
                    } else {
                      json2.anyOf = mime.map((m) => {
                        const mFile = { ...file2, contentMediaType: m };
                        return mFile;
                      });
                    }
                  } else {
                    Object.assign(json2, file2);
                  }
                  break;
                }
                case "transform": {
                  if (this.unrepresentable === "throw") {
                    throw new Error("Transforms cannot be represented in JSON Schema");
                  }
                  break;
                }
                case "nullable": {
                  const inner = this.process(def.innerType, params);
                  _json.anyOf = [inner, { type: "null" }];
                  break;
                }
                case "nonoptional": {
                  this.process(def.innerType, params);
                  result2.ref = def.innerType;
                  break;
                }
                case "success": {
                  const json2 = _json;
                  json2.type = "boolean";
                  break;
                }
                case "default": {
                  this.process(def.innerType, params);
                  result2.ref = def.innerType;
                  _json.default = JSON.parse(JSON.stringify(def.defaultValue));
                  break;
                }
                case "prefault": {
                  this.process(def.innerType, params);
                  result2.ref = def.innerType;
                  if (this.io === "input")
                    _json._prefault = JSON.parse(JSON.stringify(def.defaultValue));
                  break;
                }
                case "catch": {
                  this.process(def.innerType, params);
                  result2.ref = def.innerType;
                  let catchValue;
                  try {
                    catchValue = def.catchValue(void 0);
                  } catch {
                    throw new Error("Dynamic catch values are not supported in JSON Schema");
                  }
                  _json.default = catchValue;
                  break;
                }
                case "nan": {
                  if (this.unrepresentable === "throw") {
                    throw new Error("NaN cannot be represented in JSON Schema");
                  }
                  break;
                }
                case "template_literal": {
                  const json2 = _json;
                  const pattern = schema._zod.pattern;
                  if (!pattern)
                    throw new Error("Pattern not found in template literal");
                  json2.type = "string";
                  json2.pattern = pattern.source;
                  break;
                }
                case "pipe": {
                  const innerType = this.io === "input" ? def.in._zod.def.type === "transform" ? def.out : def.in : def.out;
                  this.process(innerType, params);
                  result2.ref = innerType;
                  break;
                }
                case "readonly": {
                  this.process(def.innerType, params);
                  result2.ref = def.innerType;
                  _json.readOnly = true;
                  break;
                }
                // passthrough types
                case "promise": {
                  this.process(def.innerType, params);
                  result2.ref = def.innerType;
                  break;
                }
                case "optional": {
                  this.process(def.innerType, params);
                  result2.ref = def.innerType;
                  break;
                }
                case "lazy": {
                  const innerType = schema._zod.innerType;
                  this.process(innerType, params);
                  result2.ref = innerType;
                  break;
                }
                case "custom": {
                  if (this.unrepresentable === "throw") {
                    throw new Error("Custom types cannot be represented in JSON Schema");
                  }
                  break;
                }
                default: {
                  def;
                }
              }
            }
          }
          const meta = this.metadataRegistry.get(schema);
          if (meta)
            Object.assign(result2.schema, meta);
          if (this.io === "input" && isTransforming(schema)) {
            delete result2.schema.examples;
            delete result2.schema.default;
          }
          if (this.io === "input" && result2.schema._prefault)
            (_a = result2.schema).default ?? (_a.default = result2.schema._prefault);
          delete result2.schema._prefault;
          const _result = this.seen.get(schema);
          return _result.schema;
        }
        emit(schema, _params) {
          const params = {
            cycles: _params?.cycles ?? "ref",
            reused: _params?.reused ?? "inline",
            // unrepresentable: _params?.unrepresentable ?? "throw",
            // uri: _params?.uri ?? ((id) => `${id}`),
            external: _params?.external ?? void 0
          };
          const root = this.seen.get(schema);
          if (!root)
            throw new Error("Unprocessed schema. This is a bug in Zod.");
          const makeURI = (entry) => {
            const defsSegment = this.target === "draft-2020-12" ? "$defs" : "definitions";
            if (params.external) {
              const externalId = params.external.registry.get(entry[0])?.id;
              const uriGenerator = params.external.uri ?? ((id2) => id2);
              if (externalId) {
                return { ref: uriGenerator(externalId) };
              }
              const id = entry[1].defId ?? entry[1].schema.id ?? `schema${this.counter++}`;
              entry[1].defId = id;
              return { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${id}` };
            }
            if (entry[1] === root) {
              return { ref: "#" };
            }
            const uriPrefix = `#`;
            const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
            const defId = entry[1].schema.id ?? `__schema${this.counter++}`;
            return { defId, ref: defUriPrefix + defId };
          };
          const extractToDef = (entry) => {
            if (entry[1].schema.$ref) {
              return;
            }
            const seen = entry[1];
            const { ref, defId } = makeURI(entry);
            seen.def = { ...seen.schema };
            if (defId)
              seen.defId = defId;
            const schema2 = seen.schema;
            for (const key in schema2) {
              delete schema2[key];
            }
            schema2.$ref = ref;
          };
          if (params.cycles === "throw") {
            for (const entry of this.seen.entries()) {
              const seen = entry[1];
              if (seen.cycle) {
                throw new Error(`Cycle detected: #/${seen.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
              }
            }
          }
          for (const entry of this.seen.entries()) {
            const seen = entry[1];
            if (schema === entry[0]) {
              extractToDef(entry);
              continue;
            }
            if (params.external) {
              const ext = params.external.registry.get(entry[0])?.id;
              if (schema !== entry[0] && ext) {
                extractToDef(entry);
                continue;
              }
            }
            const id = this.metadataRegistry.get(entry[0])?.id;
            if (id) {
              extractToDef(entry);
              continue;
            }
            if (seen.cycle) {
              extractToDef(entry);
              continue;
            }
            if (seen.count > 1) {
              if (params.reused === "ref") {
                extractToDef(entry);
                continue;
              }
            }
          }
          const flattenRef = (zodSchema, params2) => {
            const seen = this.seen.get(zodSchema);
            const schema2 = seen.def ?? seen.schema;
            const _cached = { ...schema2 };
            if (seen.ref === null) {
              return;
            }
            const ref = seen.ref;
            seen.ref = null;
            if (ref) {
              flattenRef(ref, params2);
              const refSchema = this.seen.get(ref).schema;
              if (refSchema.$ref && params2.target === "draft-7") {
                schema2.allOf = schema2.allOf ?? [];
                schema2.allOf.push(refSchema);
              } else {
                Object.assign(schema2, refSchema);
                Object.assign(schema2, _cached);
              }
            }
            if (!seen.isParent)
              this.override({
                zodSchema,
                jsonSchema: schema2,
                path: seen.path ?? []
              });
          };
          for (const entry of [...this.seen.entries()].reverse()) {
            flattenRef(entry[0], { target: this.target });
          }
          const result2 = {};
          if (this.target === "draft-2020-12") {
            result2.$schema = "https://json-schema.org/draft/2020-12/schema";
          } else if (this.target === "draft-7") {
            result2.$schema = "http://json-schema.org/draft-07/schema#";
          } else {
            console.warn(`Invalid target: ${this.target}`);
          }
          if (params.external?.uri) {
            const id = params.external.registry.get(schema)?.id;
            if (!id)
              throw new Error("Schema is missing an `id` property");
            result2.$id = params.external.uri(id);
          }
          Object.assign(result2, root.def);
          const defs = params.external?.defs ?? {};
          for (const entry of this.seen.entries()) {
            const seen = entry[1];
            if (seen.def && seen.defId) {
              defs[seen.defId] = seen.def;
            }
          }
          if (params.external) {
          } else {
            if (Object.keys(defs).length > 0) {
              if (this.target === "draft-2020-12") {
                result2.$defs = defs;
              } else {
                result2.definitions = defs;
              }
            }
          }
          try {
            return JSON.parse(JSON.stringify(result2));
          } catch (_err) {
            throw new Error("Error converting schema to JSON.");
          }
        }
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/json-schema.js
  var json_schema_exports = {};
  var init_json_schema = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/json-schema.js"() {
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/index.js
  var core_exports2 = {};
  __export(core_exports2, {
    $ZodAny: () => $ZodAny,
    $ZodArray: () => $ZodArray,
    $ZodAsyncError: () => $ZodAsyncError,
    $ZodBase64: () => $ZodBase64,
    $ZodBase64URL: () => $ZodBase64URL,
    $ZodBigInt: () => $ZodBigInt,
    $ZodBigIntFormat: () => $ZodBigIntFormat,
    $ZodBoolean: () => $ZodBoolean,
    $ZodCIDRv4: () => $ZodCIDRv4,
    $ZodCIDRv6: () => $ZodCIDRv6,
    $ZodCUID: () => $ZodCUID,
    $ZodCUID2: () => $ZodCUID2,
    $ZodCatch: () => $ZodCatch,
    $ZodCheck: () => $ZodCheck,
    $ZodCheckBigIntFormat: () => $ZodCheckBigIntFormat,
    $ZodCheckEndsWith: () => $ZodCheckEndsWith,
    $ZodCheckGreaterThan: () => $ZodCheckGreaterThan,
    $ZodCheckIncludes: () => $ZodCheckIncludes,
    $ZodCheckLengthEquals: () => $ZodCheckLengthEquals,
    $ZodCheckLessThan: () => $ZodCheckLessThan,
    $ZodCheckLowerCase: () => $ZodCheckLowerCase,
    $ZodCheckMaxLength: () => $ZodCheckMaxLength,
    $ZodCheckMaxSize: () => $ZodCheckMaxSize,
    $ZodCheckMimeType: () => $ZodCheckMimeType,
    $ZodCheckMinLength: () => $ZodCheckMinLength,
    $ZodCheckMinSize: () => $ZodCheckMinSize,
    $ZodCheckMultipleOf: () => $ZodCheckMultipleOf,
    $ZodCheckNumberFormat: () => $ZodCheckNumberFormat,
    $ZodCheckOverwrite: () => $ZodCheckOverwrite,
    $ZodCheckProperty: () => $ZodCheckProperty,
    $ZodCheckRegex: () => $ZodCheckRegex,
    $ZodCheckSizeEquals: () => $ZodCheckSizeEquals,
    $ZodCheckStartsWith: () => $ZodCheckStartsWith,
    $ZodCheckStringFormat: () => $ZodCheckStringFormat,
    $ZodCheckUpperCase: () => $ZodCheckUpperCase,
    $ZodCustom: () => $ZodCustom,
    $ZodCustomStringFormat: () => $ZodCustomStringFormat,
    $ZodDate: () => $ZodDate,
    $ZodDefault: () => $ZodDefault,
    $ZodDiscriminatedUnion: () => $ZodDiscriminatedUnion,
    $ZodE164: () => $ZodE164,
    $ZodEmail: () => $ZodEmail,
    $ZodEmoji: () => $ZodEmoji,
    $ZodEnum: () => $ZodEnum,
    $ZodError: () => $ZodError,
    $ZodFile: () => $ZodFile,
    $ZodFunction: () => $ZodFunction,
    $ZodGUID: () => $ZodGUID,
    $ZodIPv4: () => $ZodIPv4,
    $ZodIPv6: () => $ZodIPv6,
    $ZodISODate: () => $ZodISODate,
    $ZodISODateTime: () => $ZodISODateTime,
    $ZodISODuration: () => $ZodISODuration,
    $ZodISOTime: () => $ZodISOTime,
    $ZodIntersection: () => $ZodIntersection,
    $ZodJWT: () => $ZodJWT,
    $ZodKSUID: () => $ZodKSUID,
    $ZodLazy: () => $ZodLazy,
    $ZodLiteral: () => $ZodLiteral,
    $ZodMap: () => $ZodMap,
    $ZodNaN: () => $ZodNaN,
    $ZodNanoID: () => $ZodNanoID,
    $ZodNever: () => $ZodNever,
    $ZodNonOptional: () => $ZodNonOptional,
    $ZodNull: () => $ZodNull,
    $ZodNullable: () => $ZodNullable,
    $ZodNumber: () => $ZodNumber,
    $ZodNumberFormat: () => $ZodNumberFormat,
    $ZodObject: () => $ZodObject,
    $ZodOptional: () => $ZodOptional,
    $ZodPipe: () => $ZodPipe,
    $ZodPrefault: () => $ZodPrefault,
    $ZodPromise: () => $ZodPromise,
    $ZodReadonly: () => $ZodReadonly,
    $ZodRealError: () => $ZodRealError,
    $ZodRecord: () => $ZodRecord,
    $ZodRegistry: () => $ZodRegistry,
    $ZodSet: () => $ZodSet,
    $ZodString: () => $ZodString,
    $ZodStringFormat: () => $ZodStringFormat,
    $ZodSuccess: () => $ZodSuccess,
    $ZodSymbol: () => $ZodSymbol,
    $ZodTemplateLiteral: () => $ZodTemplateLiteral,
    $ZodTransform: () => $ZodTransform,
    $ZodTuple: () => $ZodTuple,
    $ZodType: () => $ZodType,
    $ZodULID: () => $ZodULID,
    $ZodURL: () => $ZodURL,
    $ZodUUID: () => $ZodUUID,
    $ZodUndefined: () => $ZodUndefined,
    $ZodUnion: () => $ZodUnion,
    $ZodUnknown: () => $ZodUnknown,
    $ZodVoid: () => $ZodVoid,
    $ZodXID: () => $ZodXID,
    $brand: () => $brand,
    $constructor: () => $constructor,
    $input: () => $input,
    $output: () => $output,
    Doc: () => Doc,
    JSONSchema: () => json_schema_exports,
    JSONSchemaGenerator: () => JSONSchemaGenerator,
    NEVER: () => NEVER,
    TimePrecision: () => TimePrecision,
    _any: () => _any,
    _array: () => _array,
    _base64: () => _base64,
    _base64url: () => _base64url,
    _bigint: () => _bigint,
    _boolean: () => _boolean,
    _catch: () => _catch,
    _cidrv4: () => _cidrv4,
    _cidrv6: () => _cidrv6,
    _coercedBigint: () => _coercedBigint,
    _coercedBoolean: () => _coercedBoolean,
    _coercedDate: () => _coercedDate,
    _coercedNumber: () => _coercedNumber,
    _coercedString: () => _coercedString,
    _cuid: () => _cuid,
    _cuid2: () => _cuid2,
    _custom: () => _custom,
    _date: () => _date,
    _default: () => _default,
    _discriminatedUnion: () => _discriminatedUnion,
    _e164: () => _e164,
    _email: () => _email,
    _emoji: () => _emoji2,
    _endsWith: () => _endsWith,
    _enum: () => _enum,
    _file: () => _file,
    _float32: () => _float32,
    _float64: () => _float64,
    _gt: () => _gt,
    _gte: () => _gte,
    _guid: () => _guid,
    _includes: () => _includes,
    _int: () => _int,
    _int32: () => _int32,
    _int64: () => _int64,
    _intersection: () => _intersection,
    _ipv4: () => _ipv4,
    _ipv6: () => _ipv6,
    _isoDate: () => _isoDate,
    _isoDateTime: () => _isoDateTime,
    _isoDuration: () => _isoDuration,
    _isoTime: () => _isoTime,
    _jwt: () => _jwt,
    _ksuid: () => _ksuid,
    _lazy: () => _lazy,
    _length: () => _length,
    _literal: () => _literal,
    _lowercase: () => _lowercase,
    _lt: () => _lt,
    _lte: () => _lte,
    _map: () => _map,
    _max: () => _lte,
    _maxLength: () => _maxLength,
    _maxSize: () => _maxSize,
    _mime: () => _mime,
    _min: () => _gte,
    _minLength: () => _minLength,
    _minSize: () => _minSize,
    _multipleOf: () => _multipleOf,
    _nan: () => _nan,
    _nanoid: () => _nanoid,
    _nativeEnum: () => _nativeEnum,
    _negative: () => _negative,
    _never: () => _never,
    _nonnegative: () => _nonnegative,
    _nonoptional: () => _nonoptional,
    _nonpositive: () => _nonpositive,
    _normalize: () => _normalize,
    _null: () => _null2,
    _nullable: () => _nullable,
    _number: () => _number,
    _optional: () => _optional,
    _overwrite: () => _overwrite,
    _parse: () => _parse,
    _parseAsync: () => _parseAsync,
    _pipe: () => _pipe,
    _positive: () => _positive,
    _promise: () => _promise,
    _property: () => _property,
    _readonly: () => _readonly,
    _record: () => _record,
    _refine: () => _refine,
    _regex: () => _regex,
    _safeParse: () => _safeParse,
    _safeParseAsync: () => _safeParseAsync,
    _set: () => _set,
    _size: () => _size,
    _startsWith: () => _startsWith,
    _string: () => _string,
    _stringFormat: () => _stringFormat,
    _stringbool: () => _stringbool,
    _success: () => _success,
    _symbol: () => _symbol,
    _templateLiteral: () => _templateLiteral,
    _toLowerCase: () => _toLowerCase,
    _toUpperCase: () => _toUpperCase,
    _transform: () => _transform,
    _trim: () => _trim,
    _tuple: () => _tuple,
    _uint32: () => _uint32,
    _uint64: () => _uint64,
    _ulid: () => _ulid,
    _undefined: () => _undefined2,
    _union: () => _union,
    _unknown: () => _unknown,
    _uppercase: () => _uppercase,
    _url: () => _url,
    _uuid: () => _uuid,
    _uuidv4: () => _uuidv4,
    _uuidv6: () => _uuidv6,
    _uuidv7: () => _uuidv7,
    _void: () => _void,
    _xid: () => _xid,
    clone: () => clone,
    config: () => config,
    flattenError: () => flattenError,
    formatError: () => formatError,
    function: () => _function,
    globalConfig: () => globalConfig,
    globalRegistry: () => globalRegistry,
    isValidBase64: () => isValidBase64,
    isValidBase64URL: () => isValidBase64URL,
    isValidJWT: () => isValidJWT,
    locales: () => locales_exports,
    parse: () => parse,
    parseAsync: () => parseAsync,
    prettifyError: () => prettifyError,
    regexes: () => regexes_exports,
    registry: () => registry,
    safeParse: () => safeParse,
    safeParseAsync: () => safeParseAsync,
    toDotPath: () => toDotPath,
    toJSONSchema: () => toJSONSchema,
    treeifyError: () => treeifyError,
    util: () => util_exports,
    version: () => version
  });
  var init_core2 = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/core/index.js"() {
      init_core();
      init_parse();
      init_errors();
      init_schemas();
      init_checks();
      init_versions();
      init_util();
      init_regexes();
      init_locales();
      init_registries();
      init_doc();
      init_function();
      init_api();
      init_to_json_schema();
      init_json_schema();
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/checks.js
  var init_checks2 = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/checks.js"() {
      init_core2();
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/iso.js
  var iso_exports = {};
  __export(iso_exports, {
    ZodISODate: () => ZodISODate,
    ZodISODateTime: () => ZodISODateTime,
    ZodISODuration: () => ZodISODuration,
    ZodISOTime: () => ZodISOTime,
    date: () => date2,
    datetime: () => datetime2,
    duration: () => duration2,
    time: () => time2
  });
  function datetime2(params) {
    return _isoDateTime(ZodISODateTime, params);
  }
  function date2(params) {
    return _isoDate(ZodISODate, params);
  }
  function time2(params) {
    return _isoTime(ZodISOTime, params);
  }
  function duration2(params) {
    return _isoDuration(ZodISODuration, params);
  }
  var ZodISODateTime, ZodISODate, ZodISOTime, ZodISODuration;
  var init_iso = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/iso.js"() {
      init_core2();
      init_schemas2();
      ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
        $ZodISODateTime.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
        $ZodISODate.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
        $ZodISOTime.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
        $ZodISODuration.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/errors.js
  var initializer2, ZodError, ZodRealError;
  var init_errors2 = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/errors.js"() {
      init_core2();
      init_core2();
      initializer2 = (inst, issues) => {
        $ZodError.init(inst, issues);
        inst.name = "ZodError";
        Object.defineProperties(inst, {
          format: {
            value: (mapper) => formatError(inst, mapper)
            // enumerable: false,
          },
          flatten: {
            value: (mapper) => flattenError(inst, mapper)
            // enumerable: false,
          },
          addIssue: {
            value: (issue2) => inst.issues.push(issue2)
            // enumerable: false,
          },
          addIssues: {
            value: (issues2) => inst.issues.push(...issues2)
            // enumerable: false,
          },
          isEmpty: {
            get() {
              return inst.issues.length === 0;
            }
            // enumerable: false,
          }
        });
      };
      ZodError = $constructor("ZodError", initializer2);
      ZodRealError = $constructor("ZodError", initializer2, {
        Parent: Error
      });
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/parse.js
  var parse2, parseAsync2, safeParse2, safeParseAsync2;
  var init_parse2 = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/parse.js"() {
      init_core2();
      init_errors2();
      parse2 = /* @__PURE__ */ _parse(ZodRealError);
      parseAsync2 = /* @__PURE__ */ _parseAsync(ZodRealError);
      safeParse2 = /* @__PURE__ */ _safeParse(ZodRealError);
      safeParseAsync2 = /* @__PURE__ */ _safeParseAsync(ZodRealError);
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/schemas.js
  function string2(params) {
    return _string(ZodString, params);
  }
  function email2(params) {
    return _email(ZodEmail, params);
  }
  function guid2(params) {
    return _guid(ZodGUID, params);
  }
  function uuid2(params) {
    return _uuid(ZodUUID, params);
  }
  function uuidv4(params) {
    return _uuidv4(ZodUUID, params);
  }
  function uuidv6(params) {
    return _uuidv6(ZodUUID, params);
  }
  function uuidv7(params) {
    return _uuidv7(ZodUUID, params);
  }
  function url(params) {
    return _url(ZodURL, params);
  }
  function emoji2(params) {
    return _emoji2(ZodEmoji, params);
  }
  function nanoid2(params) {
    return _nanoid(ZodNanoID, params);
  }
  function cuid3(params) {
    return _cuid(ZodCUID, params);
  }
  function cuid22(params) {
    return _cuid2(ZodCUID2, params);
  }
  function ulid2(params) {
    return _ulid(ZodULID, params);
  }
  function xid2(params) {
    return _xid(ZodXID, params);
  }
  function ksuid2(params) {
    return _ksuid(ZodKSUID, params);
  }
  function ipv42(params) {
    return _ipv4(ZodIPv4, params);
  }
  function ipv62(params) {
    return _ipv6(ZodIPv6, params);
  }
  function cidrv42(params) {
    return _cidrv4(ZodCIDRv4, params);
  }
  function cidrv62(params) {
    return _cidrv6(ZodCIDRv6, params);
  }
  function base642(params) {
    return _base64(ZodBase64, params);
  }
  function base64url2(params) {
    return _base64url(ZodBase64URL, params);
  }
  function e1642(params) {
    return _e164(ZodE164, params);
  }
  function jwt(params) {
    return _jwt(ZodJWT, params);
  }
  function stringFormat(format, fnOrRegex, _params = {}) {
    return _stringFormat(ZodCustomStringFormat, format, fnOrRegex, _params);
  }
  function number2(params) {
    return _number(ZodNumber, params);
  }
  function int(params) {
    return _int(ZodNumberFormat, params);
  }
  function float32(params) {
    return _float32(ZodNumberFormat, params);
  }
  function float64(params) {
    return _float64(ZodNumberFormat, params);
  }
  function int32(params) {
    return _int32(ZodNumberFormat, params);
  }
  function uint32(params) {
    return _uint32(ZodNumberFormat, params);
  }
  function boolean2(params) {
    return _boolean(ZodBoolean, params);
  }
  function bigint2(params) {
    return _bigint(ZodBigInt, params);
  }
  function int64(params) {
    return _int64(ZodBigIntFormat, params);
  }
  function uint64(params) {
    return _uint64(ZodBigIntFormat, params);
  }
  function symbol(params) {
    return _symbol(ZodSymbol, params);
  }
  function _undefined3(params) {
    return _undefined2(ZodUndefined, params);
  }
  function _null3(params) {
    return _null2(ZodNull, params);
  }
  function any() {
    return _any(ZodAny);
  }
  function unknown() {
    return _unknown(ZodUnknown);
  }
  function never(params) {
    return _never(ZodNever, params);
  }
  function _void2(params) {
    return _void(ZodVoid, params);
  }
  function date3(params) {
    return _date(ZodDate, params);
  }
  function array(element, params) {
    return _array(ZodArray, element, params);
  }
  function keyof(schema) {
    const shape = schema._zod.def.shape;
    return literal(Object.keys(shape));
  }
  function object(shape, params) {
    const def = {
      type: "object",
      get shape() {
        util_exports.assignProp(this, "shape", { ...shape });
        return this.shape;
      },
      ...util_exports.normalizeParams(params)
    };
    return new ZodObject(def);
  }
  function strictObject(shape, params) {
    return new ZodObject({
      type: "object",
      get shape() {
        util_exports.assignProp(this, "shape", { ...shape });
        return this.shape;
      },
      catchall: never(),
      ...util_exports.normalizeParams(params)
    });
  }
  function looseObject(shape, params) {
    return new ZodObject({
      type: "object",
      get shape() {
        util_exports.assignProp(this, "shape", { ...shape });
        return this.shape;
      },
      catchall: unknown(),
      ...util_exports.normalizeParams(params)
    });
  }
  function union(options, params) {
    return new ZodUnion({
      type: "union",
      options,
      ...util_exports.normalizeParams(params)
    });
  }
  function discriminatedUnion(discriminator, options, params) {
    return new ZodDiscriminatedUnion({
      type: "union",
      options,
      discriminator,
      ...util_exports.normalizeParams(params)
    });
  }
  function intersection(left, right) {
    return new ZodIntersection({
      type: "intersection",
      left,
      right
    });
  }
  function tuple(items, _paramsOrRest, _params) {
    const hasRest = _paramsOrRest instanceof $ZodType;
    const params = hasRest ? _params : _paramsOrRest;
    const rest = hasRest ? _paramsOrRest : null;
    return new ZodTuple({
      type: "tuple",
      items,
      rest,
      ...util_exports.normalizeParams(params)
    });
  }
  function record(keyType, valueType, params) {
    return new ZodRecord({
      type: "record",
      keyType,
      valueType,
      ...util_exports.normalizeParams(params)
    });
  }
  function partialRecord(keyType, valueType, params) {
    return new ZodRecord({
      type: "record",
      keyType: union([keyType, never()]),
      valueType,
      ...util_exports.normalizeParams(params)
    });
  }
  function map(keyType, valueType, params) {
    return new ZodMap({
      type: "map",
      keyType,
      valueType,
      ...util_exports.normalizeParams(params)
    });
  }
  function set(valueType, params) {
    return new ZodSet({
      type: "set",
      valueType,
      ...util_exports.normalizeParams(params)
    });
  }
  function _enum2(values, params) {
    const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
    return new ZodEnum({
      type: "enum",
      entries,
      ...util_exports.normalizeParams(params)
    });
  }
  function nativeEnum(entries, params) {
    return new ZodEnum({
      type: "enum",
      entries,
      ...util_exports.normalizeParams(params)
    });
  }
  function literal(value, params) {
    return new ZodLiteral({
      type: "literal",
      values: Array.isArray(value) ? value : [value],
      ...util_exports.normalizeParams(params)
    });
  }
  function file(params) {
    return _file(ZodFile, params);
  }
  function transform(fn) {
    return new ZodTransform({
      type: "transform",
      transform: fn
    });
  }
  function optional(innerType) {
    return new ZodOptional({
      type: "optional",
      innerType
    });
  }
  function nullable(innerType) {
    return new ZodNullable({
      type: "nullable",
      innerType
    });
  }
  function nullish2(innerType) {
    return optional(nullable(innerType));
  }
  function _default2(innerType, defaultValue) {
    return new ZodDefault({
      type: "default",
      innerType,
      get defaultValue() {
        return typeof defaultValue === "function" ? defaultValue() : defaultValue;
      }
    });
  }
  function prefault(innerType, defaultValue) {
    return new ZodPrefault({
      type: "prefault",
      innerType,
      get defaultValue() {
        return typeof defaultValue === "function" ? defaultValue() : defaultValue;
      }
    });
  }
  function nonoptional(innerType, params) {
    return new ZodNonOptional({
      type: "nonoptional",
      innerType,
      ...util_exports.normalizeParams(params)
    });
  }
  function success(innerType) {
    return new ZodSuccess({
      type: "success",
      innerType
    });
  }
  function _catch2(innerType, catchValue) {
    return new ZodCatch({
      type: "catch",
      innerType,
      catchValue: typeof catchValue === "function" ? catchValue : () => catchValue
    });
  }
  function nan(params) {
    return _nan(ZodNaN, params);
  }
  function pipe(in_, out) {
    return new ZodPipe({
      type: "pipe",
      in: in_,
      out
      // ...util.normalizeParams(params),
    });
  }
  function readonly(innerType) {
    return new ZodReadonly({
      type: "readonly",
      innerType
    });
  }
  function templateLiteral(parts, params) {
    return new ZodTemplateLiteral({
      type: "template_literal",
      parts,
      ...util_exports.normalizeParams(params)
    });
  }
  function lazy(getter) {
    return new ZodLazy({
      type: "lazy",
      getter
    });
  }
  function promise(innerType) {
    return new ZodPromise({
      type: "promise",
      innerType
    });
  }
  function check(fn) {
    const ch = new $ZodCheck({
      check: "custom"
      // ...util.normalizeParams(params),
    });
    ch._zod.check = fn;
    return ch;
  }
  function custom(fn, _params) {
    return _custom(ZodCustom, fn ?? (() => true), _params);
  }
  function refine(fn, _params = {}) {
    return _refine(ZodCustom, fn, _params);
  }
  function superRefine(fn) {
    const ch = check((payload) => {
      payload.addIssue = (issue2) => {
        if (typeof issue2 === "string") {
          payload.issues.push(util_exports.issue(issue2, payload.value, ch._zod.def));
        } else {
          const _issue = issue2;
          if (_issue.fatal)
            _issue.continue = false;
          _issue.code ?? (_issue.code = "custom");
          _issue.input ?? (_issue.input = payload.value);
          _issue.inst ?? (_issue.inst = ch);
          _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
          payload.issues.push(util_exports.issue(_issue));
        }
      };
      return fn(payload.value, payload);
    });
    return ch;
  }
  function _instanceof(cls, params = {
    error: `Input not instance of ${cls.name}`
  }) {
    const inst = new ZodCustom({
      type: "custom",
      check: "custom",
      fn: (data) => data instanceof cls,
      abort: true,
      ...util_exports.normalizeParams(params)
    });
    inst._zod.bag.Class = cls;
    return inst;
  }
  function json(params) {
    const jsonSchema = lazy(() => {
      return union([string2(params), number2(), boolean2(), _null3(), array(jsonSchema), record(string2(), jsonSchema)]);
    });
    return jsonSchema;
  }
  function preprocess(fn, schema) {
    return pipe(transform(fn), schema);
  }
  var ZodType, _ZodString, ZodString, ZodStringFormat, ZodEmail, ZodGUID, ZodUUID, ZodURL, ZodEmoji, ZodNanoID, ZodCUID, ZodCUID2, ZodULID, ZodXID, ZodKSUID, ZodIPv4, ZodIPv6, ZodCIDRv4, ZodCIDRv6, ZodBase64, ZodBase64URL, ZodE164, ZodJWT, ZodCustomStringFormat, ZodNumber, ZodNumberFormat, ZodBoolean, ZodBigInt, ZodBigIntFormat, ZodSymbol, ZodUndefined, ZodNull, ZodAny, ZodUnknown, ZodNever, ZodVoid, ZodDate, ZodArray, ZodObject, ZodUnion, ZodDiscriminatedUnion, ZodIntersection, ZodTuple, ZodRecord, ZodMap, ZodSet, ZodEnum, ZodLiteral, ZodFile, ZodTransform, ZodOptional, ZodNullable, ZodDefault, ZodPrefault, ZodNonOptional, ZodSuccess, ZodCatch, ZodNaN, ZodPipe, ZodReadonly, ZodTemplateLiteral, ZodLazy, ZodPromise, ZodCustom, stringbool;
  var init_schemas2 = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/schemas.js"() {
      init_core2();
      init_core2();
      init_checks2();
      init_iso();
      init_parse2();
      ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
        $ZodType.init(inst, def);
        inst.def = def;
        Object.defineProperty(inst, "_def", { value: def });
        inst.check = (...checks) => {
          return inst.clone(
            {
              ...def,
              checks: [
                ...def.checks ?? [],
                ...checks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
              ]
            }
            // { parent: true }
          );
        };
        inst.clone = (def2, params) => clone(inst, def2, params);
        inst.brand = () => inst;
        inst.register = ((reg, meta) => {
          reg.add(inst, meta);
          return inst;
        });
        inst.parse = (data, params) => parse2(inst, data, params, { callee: inst.parse });
        inst.safeParse = (data, params) => safeParse2(inst, data, params);
        inst.parseAsync = async (data, params) => parseAsync2(inst, data, params, { callee: inst.parseAsync });
        inst.safeParseAsync = async (data, params) => safeParseAsync2(inst, data, params);
        inst.spa = inst.safeParseAsync;
        inst.refine = (check2, params) => inst.check(refine(check2, params));
        inst.superRefine = (refinement) => inst.check(superRefine(refinement));
        inst.overwrite = (fn) => inst.check(_overwrite(fn));
        inst.optional = () => optional(inst);
        inst.nullable = () => nullable(inst);
        inst.nullish = () => optional(nullable(inst));
        inst.nonoptional = (params) => nonoptional(inst, params);
        inst.array = () => array(inst);
        inst.or = (arg) => union([inst, arg]);
        inst.and = (arg) => intersection(inst, arg);
        inst.transform = (tx) => pipe(inst, transform(tx));
        inst.default = (def2) => _default2(inst, def2);
        inst.prefault = (def2) => prefault(inst, def2);
        inst.catch = (params) => _catch2(inst, params);
        inst.pipe = (target) => pipe(inst, target);
        inst.readonly = () => readonly(inst);
        inst.describe = (description) => {
          const cl = inst.clone();
          globalRegistry.add(cl, { description });
          return cl;
        };
        Object.defineProperty(inst, "description", {
          get() {
            return globalRegistry.get(inst)?.description;
          },
          configurable: true
        });
        inst.meta = (...args) => {
          if (args.length === 0) {
            return globalRegistry.get(inst);
          }
          const cl = inst.clone();
          globalRegistry.add(cl, args[0]);
          return cl;
        };
        inst.isOptional = () => inst.safeParse(void 0).success;
        inst.isNullable = () => inst.safeParse(null).success;
        return inst;
      });
      _ZodString = /* @__PURE__ */ $constructor("_ZodString", (inst, def) => {
        $ZodString.init(inst, def);
        ZodType.init(inst, def);
        const bag = inst._zod.bag;
        inst.format = bag.format ?? null;
        inst.minLength = bag.minimum ?? null;
        inst.maxLength = bag.maximum ?? null;
        inst.regex = (...args) => inst.check(_regex(...args));
        inst.includes = (...args) => inst.check(_includes(...args));
        inst.startsWith = (...args) => inst.check(_startsWith(...args));
        inst.endsWith = (...args) => inst.check(_endsWith(...args));
        inst.min = (...args) => inst.check(_minLength(...args));
        inst.max = (...args) => inst.check(_maxLength(...args));
        inst.length = (...args) => inst.check(_length(...args));
        inst.nonempty = (...args) => inst.check(_minLength(1, ...args));
        inst.lowercase = (params) => inst.check(_lowercase(params));
        inst.uppercase = (params) => inst.check(_uppercase(params));
        inst.trim = () => inst.check(_trim());
        inst.normalize = (...args) => inst.check(_normalize(...args));
        inst.toLowerCase = () => inst.check(_toLowerCase());
        inst.toUpperCase = () => inst.check(_toUpperCase());
      });
      ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
        $ZodString.init(inst, def);
        _ZodString.init(inst, def);
        inst.email = (params) => inst.check(_email(ZodEmail, params));
        inst.url = (params) => inst.check(_url(ZodURL, params));
        inst.jwt = (params) => inst.check(_jwt(ZodJWT, params));
        inst.emoji = (params) => inst.check(_emoji2(ZodEmoji, params));
        inst.guid = (params) => inst.check(_guid(ZodGUID, params));
        inst.uuid = (params) => inst.check(_uuid(ZodUUID, params));
        inst.uuidv4 = (params) => inst.check(_uuidv4(ZodUUID, params));
        inst.uuidv6 = (params) => inst.check(_uuidv6(ZodUUID, params));
        inst.uuidv7 = (params) => inst.check(_uuidv7(ZodUUID, params));
        inst.nanoid = (params) => inst.check(_nanoid(ZodNanoID, params));
        inst.guid = (params) => inst.check(_guid(ZodGUID, params));
        inst.cuid = (params) => inst.check(_cuid(ZodCUID, params));
        inst.cuid2 = (params) => inst.check(_cuid2(ZodCUID2, params));
        inst.ulid = (params) => inst.check(_ulid(ZodULID, params));
        inst.base64 = (params) => inst.check(_base64(ZodBase64, params));
        inst.base64url = (params) => inst.check(_base64url(ZodBase64URL, params));
        inst.xid = (params) => inst.check(_xid(ZodXID, params));
        inst.ksuid = (params) => inst.check(_ksuid(ZodKSUID, params));
        inst.ipv4 = (params) => inst.check(_ipv4(ZodIPv4, params));
        inst.ipv6 = (params) => inst.check(_ipv6(ZodIPv6, params));
        inst.cidrv4 = (params) => inst.check(_cidrv4(ZodCIDRv4, params));
        inst.cidrv6 = (params) => inst.check(_cidrv6(ZodCIDRv6, params));
        inst.e164 = (params) => inst.check(_e164(ZodE164, params));
        inst.datetime = (params) => inst.check(datetime2(params));
        inst.date = (params) => inst.check(date2(params));
        inst.time = (params) => inst.check(time2(params));
        inst.duration = (params) => inst.check(duration2(params));
      });
      ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
        $ZodStringFormat.init(inst, def);
        _ZodString.init(inst, def);
      });
      ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
        $ZodEmail.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
        $ZodGUID.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
        $ZodUUID.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
        $ZodURL.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
        $ZodEmoji.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
        $ZodNanoID.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
        $ZodCUID.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
        $ZodCUID2.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
        $ZodULID.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
        $ZodXID.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
        $ZodKSUID.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
        $ZodIPv4.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
        $ZodIPv6.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
        $ZodCIDRv4.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
        $ZodCIDRv6.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
        $ZodBase64.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
        $ZodBase64URL.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
        $ZodE164.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
        $ZodJWT.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodCustomStringFormat = /* @__PURE__ */ $constructor("ZodCustomStringFormat", (inst, def) => {
        $ZodCustomStringFormat.init(inst, def);
        ZodStringFormat.init(inst, def);
      });
      ZodNumber = /* @__PURE__ */ $constructor("ZodNumber", (inst, def) => {
        $ZodNumber.init(inst, def);
        ZodType.init(inst, def);
        inst.gt = (value, params) => inst.check(_gt(value, params));
        inst.gte = (value, params) => inst.check(_gte(value, params));
        inst.min = (value, params) => inst.check(_gte(value, params));
        inst.lt = (value, params) => inst.check(_lt(value, params));
        inst.lte = (value, params) => inst.check(_lte(value, params));
        inst.max = (value, params) => inst.check(_lte(value, params));
        inst.int = (params) => inst.check(int(params));
        inst.safe = (params) => inst.check(int(params));
        inst.positive = (params) => inst.check(_gt(0, params));
        inst.nonnegative = (params) => inst.check(_gte(0, params));
        inst.negative = (params) => inst.check(_lt(0, params));
        inst.nonpositive = (params) => inst.check(_lte(0, params));
        inst.multipleOf = (value, params) => inst.check(_multipleOf(value, params));
        inst.step = (value, params) => inst.check(_multipleOf(value, params));
        inst.finite = () => inst;
        const bag = inst._zod.bag;
        inst.minValue = Math.max(bag.minimum ?? Number.NEGATIVE_INFINITY, bag.exclusiveMinimum ?? Number.NEGATIVE_INFINITY) ?? null;
        inst.maxValue = Math.min(bag.maximum ?? Number.POSITIVE_INFINITY, bag.exclusiveMaximum ?? Number.POSITIVE_INFINITY) ?? null;
        inst.isInt = (bag.format ?? "").includes("int") || Number.isSafeInteger(bag.multipleOf ?? 0.5);
        inst.isFinite = true;
        inst.format = bag.format ?? null;
      });
      ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
        $ZodNumberFormat.init(inst, def);
        ZodNumber.init(inst, def);
      });
      ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
        $ZodBoolean.init(inst, def);
        ZodType.init(inst, def);
      });
      ZodBigInt = /* @__PURE__ */ $constructor("ZodBigInt", (inst, def) => {
        $ZodBigInt.init(inst, def);
        ZodType.init(inst, def);
        inst.gte = (value, params) => inst.check(_gte(value, params));
        inst.min = (value, params) => inst.check(_gte(value, params));
        inst.gt = (value, params) => inst.check(_gt(value, params));
        inst.gte = (value, params) => inst.check(_gte(value, params));
        inst.min = (value, params) => inst.check(_gte(value, params));
        inst.lt = (value, params) => inst.check(_lt(value, params));
        inst.lte = (value, params) => inst.check(_lte(value, params));
        inst.max = (value, params) => inst.check(_lte(value, params));
        inst.positive = (params) => inst.check(_gt(BigInt(0), params));
        inst.negative = (params) => inst.check(_lt(BigInt(0), params));
        inst.nonpositive = (params) => inst.check(_lte(BigInt(0), params));
        inst.nonnegative = (params) => inst.check(_gte(BigInt(0), params));
        inst.multipleOf = (value, params) => inst.check(_multipleOf(value, params));
        const bag = inst._zod.bag;
        inst.minValue = bag.minimum ?? null;
        inst.maxValue = bag.maximum ?? null;
        inst.format = bag.format ?? null;
      });
      ZodBigIntFormat = /* @__PURE__ */ $constructor("ZodBigIntFormat", (inst, def) => {
        $ZodBigIntFormat.init(inst, def);
        ZodBigInt.init(inst, def);
      });
      ZodSymbol = /* @__PURE__ */ $constructor("ZodSymbol", (inst, def) => {
        $ZodSymbol.init(inst, def);
        ZodType.init(inst, def);
      });
      ZodUndefined = /* @__PURE__ */ $constructor("ZodUndefined", (inst, def) => {
        $ZodUndefined.init(inst, def);
        ZodType.init(inst, def);
      });
      ZodNull = /* @__PURE__ */ $constructor("ZodNull", (inst, def) => {
        $ZodNull.init(inst, def);
        ZodType.init(inst, def);
      });
      ZodAny = /* @__PURE__ */ $constructor("ZodAny", (inst, def) => {
        $ZodAny.init(inst, def);
        ZodType.init(inst, def);
      });
      ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
        $ZodUnknown.init(inst, def);
        ZodType.init(inst, def);
      });
      ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
        $ZodNever.init(inst, def);
        ZodType.init(inst, def);
      });
      ZodVoid = /* @__PURE__ */ $constructor("ZodVoid", (inst, def) => {
        $ZodVoid.init(inst, def);
        ZodType.init(inst, def);
      });
      ZodDate = /* @__PURE__ */ $constructor("ZodDate", (inst, def) => {
        $ZodDate.init(inst, def);
        ZodType.init(inst, def);
        inst.min = (value, params) => inst.check(_gte(value, params));
        inst.max = (value, params) => inst.check(_lte(value, params));
        const c = inst._zod.bag;
        inst.minDate = c.minimum ? new Date(c.minimum) : null;
        inst.maxDate = c.maximum ? new Date(c.maximum) : null;
      });
      ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
        $ZodArray.init(inst, def);
        ZodType.init(inst, def);
        inst.element = def.element;
        inst.min = (minLength, params) => inst.check(_minLength(minLength, params));
        inst.nonempty = (params) => inst.check(_minLength(1, params));
        inst.max = (maxLength, params) => inst.check(_maxLength(maxLength, params));
        inst.length = (len, params) => inst.check(_length(len, params));
        inst.unwrap = () => inst.element;
      });
      ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
        $ZodObject.init(inst, def);
        ZodType.init(inst, def);
        util_exports.defineLazy(inst, "shape", () => def.shape);
        inst.keyof = () => _enum2(Object.keys(inst._zod.def.shape));
        inst.catchall = (catchall) => inst.clone({ ...inst._zod.def, catchall });
        inst.passthrough = () => inst.clone({ ...inst._zod.def, catchall: unknown() });
        inst.loose = () => inst.clone({ ...inst._zod.def, catchall: unknown() });
        inst.strict = () => inst.clone({ ...inst._zod.def, catchall: never() });
        inst.strip = () => inst.clone({ ...inst._zod.def, catchall: void 0 });
        inst.extend = (incoming) => {
          return util_exports.extend(inst, incoming);
        };
        inst.merge = (other) => util_exports.merge(inst, other);
        inst.pick = (mask) => util_exports.pick(inst, mask);
        inst.omit = (mask) => util_exports.omit(inst, mask);
        inst.partial = (...args) => util_exports.partial(ZodOptional, inst, args[0]);
        inst.required = (...args) => util_exports.required(ZodNonOptional, inst, args[0]);
      });
      ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
        $ZodUnion.init(inst, def);
        ZodType.init(inst, def);
        inst.options = def.options;
      });
      ZodDiscriminatedUnion = /* @__PURE__ */ $constructor("ZodDiscriminatedUnion", (inst, def) => {
        ZodUnion.init(inst, def);
        $ZodDiscriminatedUnion.init(inst, def);
      });
      ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
        $ZodIntersection.init(inst, def);
        ZodType.init(inst, def);
      });
      ZodTuple = /* @__PURE__ */ $constructor("ZodTuple", (inst, def) => {
        $ZodTuple.init(inst, def);
        ZodType.init(inst, def);
        inst.rest = (rest) => inst.clone({
          ...inst._zod.def,
          rest
        });
      });
      ZodRecord = /* @__PURE__ */ $constructor("ZodRecord", (inst, def) => {
        $ZodRecord.init(inst, def);
        ZodType.init(inst, def);
        inst.keyType = def.keyType;
        inst.valueType = def.valueType;
      });
      ZodMap = /* @__PURE__ */ $constructor("ZodMap", (inst, def) => {
        $ZodMap.init(inst, def);
        ZodType.init(inst, def);
        inst.keyType = def.keyType;
        inst.valueType = def.valueType;
      });
      ZodSet = /* @__PURE__ */ $constructor("ZodSet", (inst, def) => {
        $ZodSet.init(inst, def);
        ZodType.init(inst, def);
        inst.min = (...args) => inst.check(_minSize(...args));
        inst.nonempty = (params) => inst.check(_minSize(1, params));
        inst.max = (...args) => inst.check(_maxSize(...args));
        inst.size = (...args) => inst.check(_size(...args));
      });
      ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
        $ZodEnum.init(inst, def);
        ZodType.init(inst, def);
        inst.enum = def.entries;
        inst.options = Object.values(def.entries);
        const keys = new Set(Object.keys(def.entries));
        inst.extract = (values, params) => {
          const newEntries = {};
          for (const value of values) {
            if (keys.has(value)) {
              newEntries[value] = def.entries[value];
            } else
              throw new Error(`Key ${value} not found in enum`);
          }
          return new ZodEnum({
            ...def,
            checks: [],
            ...util_exports.normalizeParams(params),
            entries: newEntries
          });
        };
        inst.exclude = (values, params) => {
          const newEntries = { ...def.entries };
          for (const value of values) {
            if (keys.has(value)) {
              delete newEntries[value];
            } else
              throw new Error(`Key ${value} not found in enum`);
          }
          return new ZodEnum({
            ...def,
            checks: [],
            ...util_exports.normalizeParams(params),
            entries: newEntries
          });
        };
      });
      ZodLiteral = /* @__PURE__ */ $constructor("ZodLiteral", (inst, def) => {
        $ZodLiteral.init(inst, def);
        ZodType.init(inst, def);
        inst.values = new Set(def.values);
        Object.defineProperty(inst, "value", {
          get() {
            if (def.values.length > 1) {
              throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
            }
            return def.values[0];
          }
        });
      });
      ZodFile = /* @__PURE__ */ $constructor("ZodFile", (inst, def) => {
        $ZodFile.init(inst, def);
        ZodType.init(inst, def);
        inst.min = (size, params) => inst.check(_minSize(size, params));
        inst.max = (size, params) => inst.check(_maxSize(size, params));
        inst.mime = (types, params) => inst.check(_mime(Array.isArray(types) ? types : [types], params));
      });
      ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
        $ZodTransform.init(inst, def);
        ZodType.init(inst, def);
        inst._zod.parse = (payload, _ctx) => {
          payload.addIssue = (issue2) => {
            if (typeof issue2 === "string") {
              payload.issues.push(util_exports.issue(issue2, payload.value, def));
            } else {
              const _issue = issue2;
              if (_issue.fatal)
                _issue.continue = false;
              _issue.code ?? (_issue.code = "custom");
              _issue.input ?? (_issue.input = payload.value);
              _issue.inst ?? (_issue.inst = inst);
              _issue.continue ?? (_issue.continue = true);
              payload.issues.push(util_exports.issue(_issue));
            }
          };
          const output = def.transform(payload.value, payload);
          if (output instanceof Promise) {
            return output.then((output2) => {
              payload.value = output2;
              return payload;
            });
          }
          payload.value = output;
          return payload;
        };
      });
      ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
        $ZodOptional.init(inst, def);
        ZodType.init(inst, def);
        inst.unwrap = () => inst._zod.def.innerType;
      });
      ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
        $ZodNullable.init(inst, def);
        ZodType.init(inst, def);
        inst.unwrap = () => inst._zod.def.innerType;
      });
      ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
        $ZodDefault.init(inst, def);
        ZodType.init(inst, def);
        inst.unwrap = () => inst._zod.def.innerType;
        inst.removeDefault = inst.unwrap;
      });
      ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
        $ZodPrefault.init(inst, def);
        ZodType.init(inst, def);
        inst.unwrap = () => inst._zod.def.innerType;
      });
      ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
        $ZodNonOptional.init(inst, def);
        ZodType.init(inst, def);
        inst.unwrap = () => inst._zod.def.innerType;
      });
      ZodSuccess = /* @__PURE__ */ $constructor("ZodSuccess", (inst, def) => {
        $ZodSuccess.init(inst, def);
        ZodType.init(inst, def);
        inst.unwrap = () => inst._zod.def.innerType;
      });
      ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
        $ZodCatch.init(inst, def);
        ZodType.init(inst, def);
        inst.unwrap = () => inst._zod.def.innerType;
        inst.removeCatch = inst.unwrap;
      });
      ZodNaN = /* @__PURE__ */ $constructor("ZodNaN", (inst, def) => {
        $ZodNaN.init(inst, def);
        ZodType.init(inst, def);
      });
      ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
        $ZodPipe.init(inst, def);
        ZodType.init(inst, def);
        inst.in = def.in;
        inst.out = def.out;
      });
      ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
        $ZodReadonly.init(inst, def);
        ZodType.init(inst, def);
      });
      ZodTemplateLiteral = /* @__PURE__ */ $constructor("ZodTemplateLiteral", (inst, def) => {
        $ZodTemplateLiteral.init(inst, def);
        ZodType.init(inst, def);
      });
      ZodLazy = /* @__PURE__ */ $constructor("ZodLazy", (inst, def) => {
        $ZodLazy.init(inst, def);
        ZodType.init(inst, def);
        inst.unwrap = () => inst._zod.def.getter();
      });
      ZodPromise = /* @__PURE__ */ $constructor("ZodPromise", (inst, def) => {
        $ZodPromise.init(inst, def);
        ZodType.init(inst, def);
        inst.unwrap = () => inst._zod.def.innerType;
      });
      ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
        $ZodCustom.init(inst, def);
        ZodType.init(inst, def);
      });
      stringbool = (...args) => _stringbool({
        Pipe: ZodPipe,
        Boolean: ZodBoolean,
        String: ZodString,
        Transform: ZodTransform
      }, ...args);
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/compat.js
  function setErrorMap(map2) {
    config({
      customError: map2
    });
  }
  function getErrorMap() {
    return config().customError;
  }
  var ZodIssueCode;
  var init_compat = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/compat.js"() {
      init_core2();
      ZodIssueCode = {
        invalid_type: "invalid_type",
        too_big: "too_big",
        too_small: "too_small",
        invalid_format: "invalid_format",
        not_multiple_of: "not_multiple_of",
        unrecognized_keys: "unrecognized_keys",
        invalid_union: "invalid_union",
        invalid_key: "invalid_key",
        invalid_element: "invalid_element",
        invalid_value: "invalid_value",
        custom: "custom"
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/coerce.js
  var coerce_exports = {};
  __export(coerce_exports, {
    bigint: () => bigint3,
    boolean: () => boolean3,
    date: () => date4,
    number: () => number3,
    string: () => string3
  });
  function string3(params) {
    return _coercedString(ZodString, params);
  }
  function number3(params) {
    return _coercedNumber(ZodNumber, params);
  }
  function boolean3(params) {
    return _coercedBoolean(ZodBoolean, params);
  }
  function bigint3(params) {
    return _coercedBigint(ZodBigInt, params);
  }
  function date4(params) {
    return _coercedDate(ZodDate, params);
  }
  var init_coerce = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/coerce.js"() {
      init_core2();
      init_schemas2();
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/external.js
  var external_exports = {};
  __export(external_exports, {
    $brand: () => $brand,
    $input: () => $input,
    $output: () => $output,
    NEVER: () => NEVER,
    TimePrecision: () => TimePrecision,
    ZodAny: () => ZodAny,
    ZodArray: () => ZodArray,
    ZodBase64: () => ZodBase64,
    ZodBase64URL: () => ZodBase64URL,
    ZodBigInt: () => ZodBigInt,
    ZodBigIntFormat: () => ZodBigIntFormat,
    ZodBoolean: () => ZodBoolean,
    ZodCIDRv4: () => ZodCIDRv4,
    ZodCIDRv6: () => ZodCIDRv6,
    ZodCUID: () => ZodCUID,
    ZodCUID2: () => ZodCUID2,
    ZodCatch: () => ZodCatch,
    ZodCustom: () => ZodCustom,
    ZodCustomStringFormat: () => ZodCustomStringFormat,
    ZodDate: () => ZodDate,
    ZodDefault: () => ZodDefault,
    ZodDiscriminatedUnion: () => ZodDiscriminatedUnion,
    ZodE164: () => ZodE164,
    ZodEmail: () => ZodEmail,
    ZodEmoji: () => ZodEmoji,
    ZodEnum: () => ZodEnum,
    ZodError: () => ZodError,
    ZodFile: () => ZodFile,
    ZodGUID: () => ZodGUID,
    ZodIPv4: () => ZodIPv4,
    ZodIPv6: () => ZodIPv6,
    ZodISODate: () => ZodISODate,
    ZodISODateTime: () => ZodISODateTime,
    ZodISODuration: () => ZodISODuration,
    ZodISOTime: () => ZodISOTime,
    ZodIntersection: () => ZodIntersection,
    ZodIssueCode: () => ZodIssueCode,
    ZodJWT: () => ZodJWT,
    ZodKSUID: () => ZodKSUID,
    ZodLazy: () => ZodLazy,
    ZodLiteral: () => ZodLiteral,
    ZodMap: () => ZodMap,
    ZodNaN: () => ZodNaN,
    ZodNanoID: () => ZodNanoID,
    ZodNever: () => ZodNever,
    ZodNonOptional: () => ZodNonOptional,
    ZodNull: () => ZodNull,
    ZodNullable: () => ZodNullable,
    ZodNumber: () => ZodNumber,
    ZodNumberFormat: () => ZodNumberFormat,
    ZodObject: () => ZodObject,
    ZodOptional: () => ZodOptional,
    ZodPipe: () => ZodPipe,
    ZodPrefault: () => ZodPrefault,
    ZodPromise: () => ZodPromise,
    ZodReadonly: () => ZodReadonly,
    ZodRealError: () => ZodRealError,
    ZodRecord: () => ZodRecord,
    ZodSet: () => ZodSet,
    ZodString: () => ZodString,
    ZodStringFormat: () => ZodStringFormat,
    ZodSuccess: () => ZodSuccess,
    ZodSymbol: () => ZodSymbol,
    ZodTemplateLiteral: () => ZodTemplateLiteral,
    ZodTransform: () => ZodTransform,
    ZodTuple: () => ZodTuple,
    ZodType: () => ZodType,
    ZodULID: () => ZodULID,
    ZodURL: () => ZodURL,
    ZodUUID: () => ZodUUID,
    ZodUndefined: () => ZodUndefined,
    ZodUnion: () => ZodUnion,
    ZodUnknown: () => ZodUnknown,
    ZodVoid: () => ZodVoid,
    ZodXID: () => ZodXID,
    _ZodString: () => _ZodString,
    _default: () => _default2,
    any: () => any,
    array: () => array,
    base64: () => base642,
    base64url: () => base64url2,
    bigint: () => bigint2,
    boolean: () => boolean2,
    catch: () => _catch2,
    check: () => check,
    cidrv4: () => cidrv42,
    cidrv6: () => cidrv62,
    clone: () => clone,
    coerce: () => coerce_exports,
    config: () => config,
    core: () => core_exports2,
    cuid: () => cuid3,
    cuid2: () => cuid22,
    custom: () => custom,
    date: () => date3,
    discriminatedUnion: () => discriminatedUnion,
    e164: () => e1642,
    email: () => email2,
    emoji: () => emoji2,
    endsWith: () => _endsWith,
    enum: () => _enum2,
    file: () => file,
    flattenError: () => flattenError,
    float32: () => float32,
    float64: () => float64,
    formatError: () => formatError,
    function: () => _function,
    getErrorMap: () => getErrorMap,
    globalRegistry: () => globalRegistry,
    gt: () => _gt,
    gte: () => _gte,
    guid: () => guid2,
    includes: () => _includes,
    instanceof: () => _instanceof,
    int: () => int,
    int32: () => int32,
    int64: () => int64,
    intersection: () => intersection,
    ipv4: () => ipv42,
    ipv6: () => ipv62,
    iso: () => iso_exports,
    json: () => json,
    jwt: () => jwt,
    keyof: () => keyof,
    ksuid: () => ksuid2,
    lazy: () => lazy,
    length: () => _length,
    literal: () => literal,
    locales: () => locales_exports,
    looseObject: () => looseObject,
    lowercase: () => _lowercase,
    lt: () => _lt,
    lte: () => _lte,
    map: () => map,
    maxLength: () => _maxLength,
    maxSize: () => _maxSize,
    mime: () => _mime,
    minLength: () => _minLength,
    minSize: () => _minSize,
    multipleOf: () => _multipleOf,
    nan: () => nan,
    nanoid: () => nanoid2,
    nativeEnum: () => nativeEnum,
    negative: () => _negative,
    never: () => never,
    nonnegative: () => _nonnegative,
    nonoptional: () => nonoptional,
    nonpositive: () => _nonpositive,
    normalize: () => _normalize,
    null: () => _null3,
    nullable: () => nullable,
    nullish: () => nullish2,
    number: () => number2,
    object: () => object,
    optional: () => optional,
    overwrite: () => _overwrite,
    parse: () => parse2,
    parseAsync: () => parseAsync2,
    partialRecord: () => partialRecord,
    pipe: () => pipe,
    positive: () => _positive,
    prefault: () => prefault,
    preprocess: () => preprocess,
    prettifyError: () => prettifyError,
    promise: () => promise,
    property: () => _property,
    readonly: () => readonly,
    record: () => record,
    refine: () => refine,
    regex: () => _regex,
    regexes: () => regexes_exports,
    registry: () => registry,
    safeParse: () => safeParse2,
    safeParseAsync: () => safeParseAsync2,
    set: () => set,
    setErrorMap: () => setErrorMap,
    size: () => _size,
    startsWith: () => _startsWith,
    strictObject: () => strictObject,
    string: () => string2,
    stringFormat: () => stringFormat,
    stringbool: () => stringbool,
    success: () => success,
    superRefine: () => superRefine,
    symbol: () => symbol,
    templateLiteral: () => templateLiteral,
    toJSONSchema: () => toJSONSchema,
    toLowerCase: () => _toLowerCase,
    toUpperCase: () => _toUpperCase,
    transform: () => transform,
    treeifyError: () => treeifyError,
    trim: () => _trim,
    tuple: () => tuple,
    uint32: () => uint32,
    uint64: () => uint64,
    ulid: () => ulid2,
    undefined: () => _undefined3,
    union: () => union,
    unknown: () => unknown,
    uppercase: () => _uppercase,
    url: () => url,
    uuid: () => uuid2,
    uuidv4: () => uuidv4,
    uuidv6: () => uuidv6,
    uuidv7: () => uuidv7,
    void: () => _void2,
    xid: () => xid2
  });
  var init_external = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/external.js"() {
      init_core2();
      init_schemas2();
      init_checks2();
      init_errors2();
      init_parse2();
      init_compat();
      init_core2();
      init_en();
      init_core2();
      init_locales();
      init_iso();
      init_iso();
      init_coerce();
      config(en_default());
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/index.js
  var init_classic = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/classic/index.js"() {
      init_external();
      init_external();
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/index.js
  var init_v4 = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/zod/v4/index.js"() {
      init_classic();
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/chalk/source/utilities.js
  function stringReplaceAll(string4, substring, postfix) {
    let index = string4.indexOf(substring);
    if (index === -1) {
      return string4;
    }
    const substringLength = substring.length;
    let endIndex = 0;
    let returnValue = "";
    do {
      returnValue += string4.slice(endIndex, index) + substring + postfix;
      endIndex = index + substringLength;
      index = string4.indexOf(substring, endIndex);
    } while (index !== -1);
    returnValue += string4.slice(endIndex);
    return returnValue;
  }
  function stringEncaseCRLFWithFirstIndex(string4, prefix, postfix, index) {
    let endIndex = 0;
    let returnValue = "";
    do {
      const isGotCR = string4[index - 1] === "\r";
      returnValue += string4.slice(endIndex, isGotCR ? index - 1 : index) + prefix + (isGotCR ? "\r\n" : "\n") + postfix;
      endIndex = index + 1;
      index = string4.indexOf("\n", endIndex);
    } while (index !== -1);
    returnValue += string4.slice(endIndex);
    return returnValue;
  }
  var init_utilities = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/chalk/source/utilities.js"() {
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/chalk/source/vendor/ansi-styles/index.js
  function assembleStyles() {
    const codes = /* @__PURE__ */ new Map();
    for (const [groupName, group] of Object.entries(styles)) {
      for (const [styleName, style] of Object.entries(group)) {
        styles[styleName] = {
          open: `\x1B[${style[0]}m`,
          close: `\x1B[${style[1]}m`
        };
        group[styleName] = styles[styleName];
        codes.set(Number.parseInt(style[0], 10), style[1]);
      }
      Object.defineProperty(styles, groupName, {
        value: group,
        enumerable: false
      });
    }
    Object.defineProperty(styles, "codes", {
      value: codes,
      enumerable: false
    });
    styles.color.close = "\x1B[39m";
    styles.bgColor.close = "\x1B[49m";
    styles.underlineColor.close = "\x1B[59m";
    styles.color.ansi = wrapAnsi16();
    styles.color.ansi256 = wrapAnsi256();
    styles.color.ansi16m = wrapAnsi16m();
    styles.bgColor.ansi = wrapAnsi16(ANSI_BACKGROUND_OFFSET);
    styles.bgColor.ansi256 = wrapAnsi256(ANSI_BACKGROUND_OFFSET);
    styles.bgColor.ansi16m = wrapAnsi16m(ANSI_BACKGROUND_OFFSET);
    styles.underlineColor.ansi = wrapUnderlineAnsi;
    styles.underlineColor.ansi256 = wrapAnsi256(ANSI_UNDERLINE_OFFSET);
    styles.underlineColor.ansi16m = wrapAnsi16m(ANSI_UNDERLINE_OFFSET);
    Object.defineProperties(styles, {
      rgbToAnsi256: {
        value(red, green, blue) {
          if (red === green && green === blue) {
            if (red < 8) {
              return 16;
            }
            if (red > 248) {
              return 231;
            }
            return Math.round((red - 8) / 247 * 24) + 232;
          }
          return 16 + 36 * Math.round(red / 255 * 5) + 6 * Math.round(green / 255 * 5) + Math.round(blue / 255 * 5);
        },
        enumerable: false
      },
      hexToRgb: {
        value(hex) {
          const matches = /[\da-f]{6}|[\da-f]{3}/i.exec(hex.toString(16));
          if (!matches) {
            return [0, 0, 0];
          }
          let [colorString] = matches;
          if (colorString.length === 3) {
            colorString = [...colorString].map((character) => character + character).join("");
          }
          const integer2 = Number.parseInt(colorString, 16);
          return [
            /* eslint-disable no-bitwise -- We need the speed */
            integer2 >> 16 & 255,
            integer2 >> 8 & 255,
            integer2 & 255
            /* eslint-enable no-bitwise */
          ];
        },
        enumerable: false
      },
      hexToAnsi256: {
        value: (hex) => styles.rgbToAnsi256(...styles.hexToRgb(hex)),
        enumerable: false
      },
      ansi256ToAnsi: {
        value(code) {
          if (code < 8) {
            return 30 + code;
          }
          if (code < 16) {
            return 90 + (code - 8);
          }
          let red;
          let green;
          let blue;
          if (code >= 232) {
            red = ((code - 232) * 10 + 8) / 255;
            green = red;
            blue = red;
          } else {
            code -= 16;
            const remainder = code % 36;
            red = Math.floor(code / 36) / 5;
            green = Math.floor(remainder / 6) / 5;
            blue = remainder % 6 / 5;
          }
          const value = Math.max(red, green, blue) * 2;
          if (value === 0) {
            return 30;
          }
          let result2 = 30 + (Math.round(blue) << 2 | Math.round(green) << 1 | Math.round(red));
          if (value === 2) {
            result2 += 60;
          }
          return result2;
        },
        enumerable: false
      },
      rgbToAnsi: {
        value: (red, green, blue) => styles.ansi256ToAnsi(styles.rgbToAnsi256(red, green, blue)),
        enumerable: false
      },
      hexToAnsi: {
        value: (hex) => styles.ansi256ToAnsi(styles.hexToAnsi256(hex)),
        enumerable: false
      }
    });
    return styles;
  }
  var ANSI_BACKGROUND_OFFSET, ANSI_UNDERLINE_OFFSET, wrapAnsi16, wrapAnsi256, wrapAnsi16m, wrapUnderlineAnsi, styles, modifierNames, foregroundColorNames, backgroundColorNames, underlineColorNames, colorNames, ansiStyles, ansi_styles_default;
  var init_ansi_styles = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/chalk/source/vendor/ansi-styles/index.js"() {
      ANSI_BACKGROUND_OFFSET = 10;
      ANSI_UNDERLINE_OFFSET = 20;
      wrapAnsi16 = (offset = 0) => (code) => `\x1B[${code + offset}m`;
      wrapAnsi256 = (offset = 0) => (code) => `\x1B[${38 + offset};5;${code}m`;
      wrapAnsi16m = (offset = 0) => (red, green, blue) => `\x1B[${38 + offset};2;${red};${green};${blue}m`;
      wrapUnderlineAnsi = (code) => `\x1B[58;5;${code < 90 ? code - 30 : code - 90 + 8}m`;
      styles = {
        modifier: {
          reset: [0, 0],
          // 21 isn't widely supported and 22 does the same thing
          bold: [1, 22],
          dim: [2, 22],
          italic: [3, 23],
          underline: [4, 24],
          // Extended underline styles (`SGR 4:x` sub-parameters). Not in upstream `ansi-styles`.
          underlineDouble: ["4:2", 24],
          underlineCurly: ["4:3", 24],
          underlineDotted: ["4:4", 24],
          underlineDashed: ["4:5", 24],
          overline: [53, 55],
          inverse: [7, 27],
          hidden: [8, 28],
          strikethrough: [9, 29]
        },
        color: {
          black: [30, 39],
          red: [31, 39],
          green: [32, 39],
          yellow: [33, 39],
          blue: [34, 39],
          magenta: [35, 39],
          cyan: [36, 39],
          white: [37, 39],
          // Bright color
          blackBright: [90, 39],
          gray: [90, 39],
          // Alias of `blackBright`
          grey: [90, 39],
          // Alias of `blackBright`
          redBright: [91, 39],
          greenBright: [92, 39],
          yellowBright: [93, 39],
          blueBright: [94, 39],
          magentaBright: [95, 39],
          cyanBright: [96, 39],
          whiteBright: [97, 39]
        },
        bgColor: {
          bgBlack: [40, 49],
          bgRed: [41, 49],
          bgGreen: [42, 49],
          bgYellow: [43, 49],
          bgBlue: [44, 49],
          bgMagenta: [45, 49],
          bgCyan: [46, 49],
          bgWhite: [47, 49],
          // Bright color
          bgBlackBright: [100, 49],
          bgGray: [100, 49],
          // Alias of `bgBlackBright`
          bgGrey: [100, 49],
          // Alias of `bgBlackBright`
          bgRedBright: [101, 49],
          bgGreenBright: [102, 49],
          bgYellowBright: [103, 49],
          bgBlueBright: [104, 49],
          bgMagentaBright: [105, 49],
          bgCyanBright: [106, 49],
          bgWhiteBright: [107, 49]
        },
        // Underline color (`SGR 58`/`59`). Not in upstream `ansi-styles`.
        underlineColor: {
          underlineBlack: ["58;5;0", 59],
          underlineRed: ["58;5;1", 59],
          underlineGreen: ["58;5;2", 59],
          underlineYellow: ["58;5;3", 59],
          underlineBlue: ["58;5;4", 59],
          underlineMagenta: ["58;5;5", 59],
          underlineCyan: ["58;5;6", 59],
          underlineWhite: ["58;5;7", 59],
          // Bright color
          underlineBlackBright: ["58;5;8", 59],
          underlineGray: ["58;5;8", 59],
          // Alias of `underlineBlackBright`
          underlineGrey: ["58;5;8", 59],
          // Alias of `underlineBlackBright`
          underlineRedBright: ["58;5;9", 59],
          underlineGreenBright: ["58;5;10", 59],
          underlineYellowBright: ["58;5;11", 59],
          underlineBlueBright: ["58;5;12", 59],
          underlineMagentaBright: ["58;5;13", 59],
          underlineCyanBright: ["58;5;14", 59],
          underlineWhiteBright: ["58;5;15", 59]
        }
      };
      modifierNames = Object.keys(styles.modifier);
      foregroundColorNames = Object.keys(styles.color);
      backgroundColorNames = Object.keys(styles.bgColor);
      underlineColorNames = Object.keys(styles.underlineColor);
      colorNames = [...foregroundColorNames, ...backgroundColorNames];
      ansiStyles = assembleStyles();
      ansi_styles_default = ansiStyles;
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/chalk/source/vendor/supports-color/browser.js
  var level, colorSupport, supportsColor, browser_default;
  var init_browser = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/chalk/source/vendor/supports-color/browser.js"() {
      level = (() => {
        if (!("navigator" in globalThis)) {
          return 0;
        }
        if (globalThis.navigator.userAgentData) {
          const brand = globalThis.navigator.userAgentData.brands.find(({ brand: brand2 }) => brand2 === "Chromium");
          if (brand?.version > 93) {
            return 3;
          }
        }
        if (/\b(?:Chrome|Chromium)\//.test(globalThis.navigator.userAgent)) {
          return 1;
        }
        return 0;
      })();
      colorSupport = level !== 0 && {
        level,
        hasBasic: true,
        has256: level >= 2,
        has16m: level >= 3
      };
      supportsColor = {
        stdout: colorSupport,
        stderr: colorSupport
      };
      browser_default = supportsColor;
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/chalk/source/index.js
  function createChalk(options) {
    return chalkFactory(options);
  }
  var stdoutColor, stderrColor, GENERATOR, STYLER, IS_EMPTY, LEVEL, styles2, assertValidLevel, levelDescriptor, applyOptions, chalkFactory, createModelConverters, usedModels, proto, createStyler, createBuilder, applyStyle, chalk, chalkStderr, source_default;
  var init_source = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/chalk/source/index.js"() {
      init_utilities();
      init_ansi_styles();
      init_browser();
      ({ stdout: stdoutColor, stderr: stderrColor } = browser_default);
      GENERATOR = /* @__PURE__ */ Symbol("GENERATOR");
      STYLER = /* @__PURE__ */ Symbol("STYLER");
      IS_EMPTY = /* @__PURE__ */ Symbol("IS_EMPTY");
      LEVEL = /* @__PURE__ */ Symbol("LEVEL");
      styles2 = /* @__PURE__ */ Object.create(null);
      assertValidLevel = (level2) => {
        if (!Number.isSafeInteger(level2) || level2 < 0 || level2 > 3) {
          throw new Error("The `level` should be an integer from 0 to 3");
        }
      };
      levelDescriptor = {
        enumerable: true,
        get() {
          return this[LEVEL];
        },
        set(level2) {
          assertValidLevel(level2);
          this[LEVEL] = level2;
        }
      };
      applyOptions = (object2, options = {}) => {
        if (options.level !== void 0) {
          assertValidLevel(options.level);
        }
        const colorLevel = stdoutColor ? stdoutColor.level : 0;
        object2[LEVEL] = options.level === void 0 ? colorLevel : options.level;
      };
      chalkFactory = (options) => {
        const chalk2 = (...strings) => strings.join(" ");
        applyOptions(chalk2, options);
        Object.setPrototypeOf(chalk2, createChalk.prototype);
        return chalk2;
      };
      Object.setPrototypeOf(createChalk.prototype, Function.prototype);
      for (const [styleName, style] of Object.entries(ansi_styles_default)) {
        styles2[styleName] = {
          get() {
            const builder = createBuilder(this, createStyler(style.open, style.close, this[STYLER]), this[IS_EMPTY]);
            Object.defineProperty(this, styleName, { value: builder });
            return builder;
          }
        };
      }
      styles2.visible = {
        get() {
          const builder = createBuilder(this, this[STYLER], true);
          Object.defineProperty(this, "visible", { value: builder });
          return builder;
        }
      };
      createModelConverters = (model, type) => {
        const style = ansi_styles_default[type];
        if (model === "rgb") {
          const ansi2 = (red, green, blue) => style.ansi(ansi_styles_default.rgbToAnsi(red, green, blue));
          const ansi256 = (red, green, blue) => style.ansi256(ansi_styles_default.rgbToAnsi256(red, green, blue));
          return [ansi2, ansi2, ansi256, style.ansi16m];
        }
        if (model === "hex") {
          const ansi2 = (hex) => style.ansi(ansi_styles_default.hexToAnsi(hex));
          const ansi256 = (hex) => style.ansi256(ansi_styles_default.hexToAnsi256(hex));
          return [ansi2, ansi2, ansi256, (hex) => style.ansi16m(...ansi_styles_default.hexToRgb(hex))];
        }
        const ansi = (code) => style.ansi(ansi_styles_default.ansi256ToAnsi(code));
        return [ansi, ansi, style.ansi256, style.ansi256];
      };
      usedModels = ["rgb", "hex", "ansi256"];
      for (const model of usedModels) {
        const capitalizedModel = model[0].toUpperCase() + model.slice(1);
        for (const [styleName, type] of [
          [model, "color"],
          ["bg" + capitalizedModel, "bgColor"],
          ["underline" + capitalizedModel, "underlineColor"]
        ]) {
          const { close } = ansi_styles_default[type];
          const converters = createModelConverters(model, type);
          styles2[styleName] = {
            get() {
              const styleFunction = function(first, second, third) {
                const open = converters[this.level](first, second, third);
                return createBuilder(this, createStyler(open, close, this[STYLER]), this[IS_EMPTY]);
              };
              Object.defineProperty(this, styleName, { value: styleFunction });
              return styleFunction;
            }
          };
        }
      }
      proto = Object.defineProperties(
        () => {
        },
        {
          ...styles2,
          level: {
            enumerable: true,
            get() {
              return this[GENERATOR].level;
            },
            set(level2) {
              this[GENERATOR].level = level2;
            }
          }
        }
      );
      createStyler = (open, close, parent) => {
        let openAll;
        let closeAll;
        if (parent === void 0) {
          openAll = open;
          closeAll = close;
        } else {
          openAll = parent.openAll + open;
          closeAll = close + parent.closeAll;
        }
        return {
          open,
          close,
          openAll,
          closeAll,
          parent
        };
      };
      createBuilder = (self, _styler, _isEmpty) => {
        const builder = (...arguments_) => {
          if (arguments_.length === 1) {
            return applyStyle(builder, "" + arguments_[0]);
          }
          if (arguments_.length === 2) {
            return applyStyle(builder, `${arguments_[0] ?? ""} ${arguments_[1] ?? ""}`);
          }
          return applyStyle(builder, arguments_.join(" "));
        };
        Object.setPrototypeOf(builder, proto);
        builder[GENERATOR] = self[GENERATOR] ?? self;
        builder[STYLER] = _styler;
        builder[IS_EMPTY] = _isEmpty;
        return builder;
      };
      applyStyle = (self, string4) => {
        if (self[GENERATOR][LEVEL] <= 0 || !string4) {
          return self[IS_EMPTY] ? "" : string4;
        }
        let styler = self[STYLER];
        if (styler === void 0) {
          return string4;
        }
        const { openAll, closeAll } = styler;
        if (string4.includes("\x1B")) {
          while (styler !== void 0) {
            string4 = stringReplaceAll(string4, styler.close, styler.open);
            styler = styler.parent;
          }
        }
        const lfIndex = string4.indexOf("\n");
        if (lfIndex !== -1) {
          string4 = stringEncaseCRLFWithFirstIndex(string4, closeAll, openAll, lfIndex);
        }
        return openAll + string4 + closeAll;
      };
      Object.defineProperties(createChalk.prototype, { ...styles2, level: levelDescriptor });
      chalk = createChalk();
      chalkStderr = createChalk({ level: stderrColor ? stderrColor.level : 0 });
      source_default = chalk;
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/@page-agent/llms/dist/lib/page-agent-llms.js
  function debug(...args) {
    console.debug(source_default.gray("[LLM]"), ...args);
  }
  function zodToOpenAITool(name, tool2) {
    return {
      type: "function",
      function: {
        name,
        description: tool2.description,
        parameters: toJSONSchema(tool2.inputSchema, { target: "openapi-3.0" })
      }
    };
  }
  function modelPatch(body, baseURL) {
    const model = body.model || "";
    if (!model) return body;
    const provider = getProvider(baseURL);
    const modelName = normalizeModelName(model);
    if (modelName.startsWith("qwen")) {
      if (provider === "openrouter" && modelName.startsWith("qwen38-max")) {
        debug("Patch Qwen3.8-max on OpenRouter: reasoning_effort=low, remove tool_choice");
        body.reasoning_effort = "low";
        delete body.tool_choice;
      } else {
        debug("Patch Qwen: disable thinking");
        body.enable_thinking = false;
      }
      if (body.temperature === void 0 && !/max|plus/.test(modelName)) {
        debug("Patch Qwen: raise temperature to 1.0");
        body.temperature = 1;
      }
    }
    if (modelName.startsWith("deepseek")) {
      debug("Patch DeepSeek: disable thinking, remove tool_choice");
      body.thinking = { type: "disabled" };
      delete body.tool_choice;
    }
    if (modelName.startsWith("gpt")) {
      if (modelName.startsWith("gpt-5")) body.verbosity = "low";
      if (modelName.includes("chat-latest")) {
        debug("Patch chat-latest: omit reasoning_effort and temperature");
        delete body.reasoning_effort;
        delete body.temperature;
      } else if (/^gpt-5[12](-|$)/.test(modelName)) {
        debug("Patch GPT-5.1/5.2: reasoning_effort=none");
        body.reasoning_effort = "none";
      } else if (/^gpt-5(-|$)/.test(modelName)) {
        debug("Patch GPT-5: reasoning_effort=minimal");
        body.reasoning_effort = "minimal";
      } else {
        debug("Patch GPT: omit reasoning_effort");
        delete body.reasoning_effort;
      }
    }
    if (modelName.startsWith("claude")) {
      if (/opus|sonnet|haiku/.test(modelName)) {
        debug("Patch Claude: disable thinking");
        body.thinking = { type: "disabled" };
        if (provider !== "openrouter") {
          if (body.tool_choice === "required") {
            debug('Applying Claude patch: convert tool_choice "required" to { type: "any" }');
            body.tool_choice = { type: "any" };
          } else if (body.tool_choice?.function?.name) {
            debug("Applying Claude patch: convert tool_choice format");
            body.tool_choice = {
              type: "tool",
              name: body.tool_choice.function.name
            };
          }
        }
      } else {
        debug("Patch Claude: reasoning_effort=low");
        body.reasoning_effort = "low";
        delete body.tool_choice;
      }
    }
    if (modelName.startsWith("gemini")) {
      debug("Patch Gemini: reasoning_effort=low");
      body.reasoning_effort = "low";
      if (/^gemini-25(?!.*pro)/.test(modelName)) {
        debug("Patch Gemini 2.5 non-Pro: reasoning_effort=none");
        body.reasoning_effort = "none";
      } else if (modelName.startsWith("gemini-35-flash") || modelName.startsWith("gemini-31-flash-lite") || modelName.startsWith("gemini-3-flash")) {
        debug("Patch Gemini 3.x Flash/Lite: reasoning_effort=minimal");
        body.reasoning_effort = "minimal";
      }
    }
    if (modelName.startsWith("glm")) {
      if (/^glm-5[3-9]/.test(modelName)) {
        debug("Patch GLM 5.3+: reasoning_effort=low");
        body.reasoning_effort = "low";
      } else {
        debug("Patch GLM: disable thinking");
        body.thinking = { type: "disabled" };
      }
    }
    if (modelName.startsWith("hy")) {
      debug("Patch Hunyuan: disable thinking, reasoning_effort=low");
      body.thinking = { type: "disabled" };
      body.reasoning_effort = "low";
    }
    if (modelName.startsWith("grok")) {
      if (/^grok-4-?3/.test(modelName)) {
        debug("Patch Grok 4.3: reasoning_effort=none");
        body.reasoning_effort = "none";
      } else if (modelName.startsWith("grok-3-mini") || modelName.startsWith("grok-code-fast")) {
        debug("Patch Grok mini/code: reasoning_effort=low");
        body.reasoning_effort = "low";
      }
    }
    if (modelName.startsWith("kimi")) {
      if (modelName.startsWith("kimi-k3")) {
        debug("Patch Kimi K3: use required tool choice, remove parallel tool calls");
        delete body.parallel_tool_calls;
        if (body.tool_choice?.function?.name) body.tool_choice = "required";
      } else if (!modelName.includes("code")) {
        debug("Patch Kimi: disable thinking");
        body.thinking = { type: "disabled" };
      }
    }
    if (modelName.startsWith("minimax")) {
      debug("Patch MiniMax: remove parallel_tool_calls");
      delete body.parallel_tool_calls;
      if (modelName.includes("m3")) {
        debug("Patch MiniMax: disable thinking");
        body.thinking = { type: "disabled" };
      }
    }
    if (provider === "openrouter") {
      const reasoningEffort = body.reasoning_effort;
      if (body.thinking?.type === "disabled" || body.enable_thinking === false || reasoningEffort === "none") body.reasoning = { enabled: false };
      else if (reasoningEffort) body.reasoning = {
        enabled: true,
        effort: reasoningEffort
      };
    }
    return body;
  }
  function normalizeModelName(modelName) {
    let normalizedName = modelName.toLowerCase();
    if (normalizedName.includes("/")) normalizedName = normalizedName.split("/")[1];
    normalizedName = normalizedName.replace(/_/g, "");
    normalizedName = normalizedName.replace(/\./g, "");
    return normalizedName;
  }
  function getProvider(baseURL) {
    if (!baseURL) return void 0;
    try {
      if (new URL(baseURL).hostname === "openrouter.ai") return "openrouter";
      return;
    } catch (e) {
      return;
    }
  }
  async function withRetry(fn, settings) {
    let attempt = 0;
    while (true) try {
      return await fn();
    } catch (error40) {
      if (error40?.name === "AbortError") throw error40;
      if (error40 instanceof InvokeError && !error40.retryable) throw error40;
      attempt++;
      if (attempt > settings.maxRetries) throw error40;
      console.debug("[LLM] retryable failure, will retry:", error40);
      settings.onRetry(attempt, error40);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  function parseLLMConfig(config2) {
    if (!config2.baseURL || !config2.model) throw new Error("[PageAgent] LLM configuration required. Please provide: baseURL, model. See: https://alibaba.github.io/page-agent/docs/features/models");
    if (config2.temperature !== void 0) console.warn("[PageAgent] LLMConfig.temperature is deprecated and will be removed in a future version. Use transformRequestBody to set it only for models you have verified accept it.");
    return {
      baseURL: config2.baseURL,
      model: config2.model,
      apiKey: config2.apiKey || "",
      temperature: config2.temperature,
      maxRetries: config2.maxRetries ?? 2,
      transformRequestBody: config2.transformRequestBody ?? ((requestBody) => requestBody),
      disableNamedToolChoice: config2.disableNamedToolChoice ?? false,
      customFetch: (config2.customFetch ?? fetch).bind(globalThis)
    };
  }
  var InvokeErrorTypes, RETRYABLE_TYPES, InvokeError, OpenAIClient, LLM;
  var init_page_agent_llms = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/@page-agent/llms/dist/lib/page-agent-llms.js"() {
      init_v4();
      init_source();
      InvokeErrorTypes = {
        NETWORK_ERROR: "network_error",
        RATE_LIMIT: "rate_limit",
        SERVER_ERROR: "server_error",
        NO_TOOL_CALL: "no_tool_call",
        INVALID_TOOL_ARGS: "invalid_tool_args",
        TOOL_EXECUTION_ERROR: "tool_execution_error",
        INVALID_RESPONSE: "invalid_response",
        INVALID_SCHEMA: "invalid_schema",
        UNKNOWN: "unknown",
        CONFIG_ERROR: "config_error",
        AUTH_ERROR: "auth_error",
        CONTEXT_LENGTH: "context_length",
        CONTENT_FILTER: "content_filter"
      };
      RETRYABLE_TYPES = [
        InvokeErrorTypes.NETWORK_ERROR,
        InvokeErrorTypes.RATE_LIMIT,
        InvokeErrorTypes.SERVER_ERROR,
        InvokeErrorTypes.NO_TOOL_CALL,
        InvokeErrorTypes.INVALID_TOOL_ARGS,
        InvokeErrorTypes.TOOL_EXECUTION_ERROR,
        InvokeErrorTypes.INVALID_RESPONSE,
        InvokeErrorTypes.INVALID_SCHEMA,
        InvokeErrorTypes.UNKNOWN
      ];
      InvokeError = class extends Error {
        type;
        retryable;
        statusCode;
        rawError;
        rawResponse;
        constructor(type, message, rawError, rawResponse) {
          super(message);
          this.name = "InvokeError";
          this.type = type;
          this.retryable = RETRYABLE_TYPES.includes(type);
          this.rawError = rawError;
          this.rawResponse = rawResponse;
        }
      };
      OpenAIClient = class {
        config;
        fetch;
        constructor(config2) {
          this.config = config2;
          this.fetch = config2.customFetch;
        }
        async invoke(messages, tools2, abortSignal, options) {
          abortSignal?.throwIfAborted();
          const openaiTools = Object.entries(tools2).map(([name, t]) => zodToOpenAITool(name, t));
          let toolChoice = "required";
          if (options?.toolChoiceName && !this.config.disableNamedToolChoice) toolChoice = {
            type: "function",
            function: { name: options.toolChoiceName }
          };
          const requestBody = {
            model: this.config.model,
            messages,
            tools: openaiTools,
            parallel_tool_calls: false,
            tool_choice: toolChoice
          };
          if (this.config.temperature !== void 0) requestBody.temperature = this.config.temperature;
          modelPatch(requestBody, this.config.baseURL);
          let transformedBody;
          try {
            transformedBody = this.config.transformRequestBody(requestBody);
          } catch (error40) {
            throw new InvokeError(InvokeErrorTypes.CONFIG_ERROR, `transformRequestBody failed: ${error40.message}`, error40);
          }
          const finalRequestBody = transformedBody ?? requestBody;
          let response;
          try {
            response = await this.fetch(`${this.config.baseURL}/chat/completions`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...this.config.apiKey && { Authorization: `Bearer ${this.config.apiKey}` }
              },
              body: JSON.stringify(finalRequestBody),
              signal: abortSignal
            });
          } catch (error40) {
            if (error40?.name === "AbortError") throw error40;
            console.error(error40);
            throw new InvokeError(InvokeErrorTypes.NETWORK_ERROR, "Network request failed", error40);
          }
          if (!response.ok) {
            let errorData;
            try {
              errorData = await response.json();
            } catch (error40) {
              if (error40?.name === "AbortError") throw error40;
            }
            const errorMessage = errorData?.error?.message || response.statusText;
            if (response.status === 401 || response.status === 403) throw new InvokeError(InvokeErrorTypes.AUTH_ERROR, `Authentication failed: ${errorMessage}`, errorData);
            if (response.status === 429) throw new InvokeError(InvokeErrorTypes.RATE_LIMIT, `Rate limit exceeded: ${errorMessage}`, errorData);
            if (response.status >= 500) throw new InvokeError(InvokeErrorTypes.SERVER_ERROR, `Server error: ${errorMessage}`, errorData);
            throw new InvokeError(InvokeErrorTypes.UNKNOWN, `HTTP ${response.status}: ${errorMessage}`, errorData);
          }
          let data;
          try {
            data = await response.json();
          } catch (error40) {
            if (error40?.name === "AbortError") throw error40;
            throw new InvokeError(InvokeErrorTypes.INVALID_RESPONSE, "Response body is not valid JSON", error40);
          }
          const choice = data.choices?.[0];
          if (!choice) throw new InvokeError(InvokeErrorTypes.INVALID_SCHEMA, "No choices in response", data);
          switch (choice.finish_reason) {
            case "tool_calls":
            case "function_call":
            case "stop":
              break;
            case "length":
              throw new InvokeError(InvokeErrorTypes.CONTEXT_LENGTH, "Response truncated: max tokens reached", void 0, data);
            case "content_filter":
              throw new InvokeError(InvokeErrorTypes.CONTENT_FILTER, "Content filtered by safety system", void 0, data);
            default:
              throw new InvokeError(InvokeErrorTypes.INVALID_SCHEMA, `Unexpected finish_reason: ${choice.finish_reason}`, void 0, data);
          }
          const normalizedChoice = (options?.normalizeResponse ? options.normalizeResponse(data) : data).choices?.[0];
          const toolCallName = normalizedChoice?.message?.tool_calls?.[0]?.function?.name;
          if (!toolCallName) throw new InvokeError(InvokeErrorTypes.NO_TOOL_CALL, "No tool call found in response", void 0, data);
          const tool2 = tools2[toolCallName];
          if (!tool2) throw new InvokeError(InvokeErrorTypes.UNKNOWN, `Tool "${toolCallName}" not found in tools`, void 0, data);
          const argString = normalizedChoice.message?.tool_calls?.[0]?.function?.arguments;
          if (!argString) throw new InvokeError(InvokeErrorTypes.INVALID_TOOL_ARGS, "No tool call arguments found", void 0, data);
          let parsedArgs;
          try {
            parsedArgs = JSON.parse(argString);
          } catch (error40) {
            throw new InvokeError(InvokeErrorTypes.INVALID_TOOL_ARGS, "Failed to parse tool arguments as JSON", error40, data);
          }
          const validation = tool2.inputSchema.safeParse(parsedArgs);
          if (!validation.success) {
            console.error(prettifyError(validation.error));
            throw new InvokeError(InvokeErrorTypes.INVALID_TOOL_ARGS, "Tool arguments validation failed", validation.error, data);
          }
          const toolInput = validation.data;
          let toolResult;
          try {
            toolResult = await tool2.execute(toolInput);
          } catch (error40) {
            if (error40?.name === "AbortError") throw error40;
            throw new InvokeError(InvokeErrorTypes.TOOL_EXECUTION_ERROR, `Tool execution failed: ${error40?.message}`, error40, data);
          }
          return {
            toolCall: {
              name: toolCallName,
              args: toolInput
            },
            toolResult,
            usage: {
              promptTokens: data.usage?.prompt_tokens ?? 0,
              completionTokens: data.usage?.completion_tokens ?? 0,
              totalTokens: data.usage?.total_tokens ?? 0,
              cachedTokens: data.usage?.prompt_tokens_details?.cached_tokens,
              reasoningTokens: data.usage?.completion_tokens_details?.reasoning_tokens
            },
            rawResponse: data,
            rawRequest: finalRequestBody
          };
        }
      };
      LLM = class extends EventTarget {
        config;
        client;
        constructor(config2) {
          super();
          this.config = parseLLMConfig(config2);
          this.client = new OpenAIClient(this.config);
        }
        /**
        * - call llm api *once*
        * - invoke tool call *once*
        * - return the result of the tool
        */
        async invoke(messages, tools2, abortSignal, options) {
          return await withRetry(async () => this.client.invoke(messages, tools2, abortSignal, options), {
            maxRetries: this.config.maxRetries,
            onRetry: (attempt, lastError) => {
              this.dispatchEvent(new CustomEvent("retry", { detail: {
                attempt,
                maxAttempts: this.config.maxRetries,
                lastError
              } }));
            }
          });
        }
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/@page-agent/core/dist/esm/page-agent-core.js
  var page_agent_core_exports = {};
  __export(page_agent_core_exports, {
    PageAgentCore: () => PageAgentCore,
    tool: () => tool
  });
  function normalizeResponse(response, tools2) {
    let resolvedArguments;
    const choice = response.choices?.[0];
    if (!choice) throw new Error("No choices in response");
    const message = choice.message;
    if (!message) throw new Error("No message in choice");
    const toolCall = message.tool_calls?.[0];
    if (toolCall?.function?.arguments) {
      resolvedArguments = safeJsonParse(toolCall.function.arguments);
      if (toolCall.function.name && toolCall.function.name !== "AgentOutput") {
        log(`#1: fixing tool_call`);
        resolvedArguments = { action: safeJsonParse(resolvedArguments) };
      }
    } else if (message.content) {
      const jsonInContent = retrieveJsonFromString(message.content.trim());
      if (jsonInContent) {
        resolvedArguments = safeJsonParse(jsonInContent);
        if (resolvedArguments?.name === "AgentOutput") {
          log(`#2: fixing tool_call`);
          resolvedArguments = safeJsonParse(resolvedArguments.arguments);
        }
        if (resolvedArguments?.type === "function") {
          log(`#3: fixing tool_call`);
          resolvedArguments = safeJsonParse(resolvedArguments.function.arguments);
        }
        if (!resolvedArguments?.action && !resolvedArguments?.evaluation_previous_goal && !resolvedArguments?.memory && !resolvedArguments?.next_goal && !resolvedArguments?.thinking) {
          log(`#4: fixing tool_call`);
          resolvedArguments = { action: safeJsonParse(resolvedArguments) };
        }
      } else throw new Error("No tool_call and the message content does not contain valid JSON");
    } else throw new Error("No tool_call nor message content is present");
    resolvedArguments = safeJsonParse(resolvedArguments);
    if (resolvedArguments.action) resolvedArguments.action = safeJsonParse(resolvedArguments.action);
    if (resolvedArguments.action && tools2) resolvedArguments.action = validateAction(resolvedArguments.action, tools2);
    if (!resolvedArguments.action) {
      log(`#5: fixing tool_call`);
      resolvedArguments.action = { wait: { seconds: 1 } };
    }
    return {
      ...response,
      choices: [{
        ...choice,
        message: {
          ...message,
          tool_calls: [{
            ...toolCall || {},
            function: {
              ...toolCall?.function || {},
              name: "AgentOutput",
              arguments: JSON.stringify(resolvedArguments)
            }
          }]
        }
      }]
    };
  }
  function validateAction(action, tools2) {
    if (typeof action !== "object" || action === null) return action;
    const toolName = Object.keys(action)[0];
    if (!toolName) return action;
    const tool2 = tools2.get(toolName);
    if (!tool2) {
      const available = Array.from(tools2.keys()).join(", ");
      throw new InvokeError(InvokeErrorTypes.INVALID_TOOL_ARGS, `Unknown action "${toolName}". Available: ${available}`);
    }
    let value = action[toolName];
    const schema = tool2.inputSchema;
    if (schema instanceof ZodObject && value !== null && typeof value !== "object") {
      const requiredKey = Object.keys(schema.shape).find((k) => !schema.shape[k].safeParse(void 0).success);
      if (requiredKey) {
        log(`coercing primitive action input for "${toolName}"`);
        value = { [requiredKey]: value };
      }
    }
    const result2 = schema.safeParse(value);
    if (!result2.success) throw new InvokeError(InvokeErrorTypes.INVALID_TOOL_ARGS, `Invalid input for action "${toolName}": ${prettifyError(result2.error)}`);
    return { [toolName]: result2.data };
  }
  function safeJsonParse(input) {
    if (typeof input === "string") try {
      return JSON.parse(input.trim());
    } catch {
      return input;
    }
    return input;
  }
  function retrieveJsonFromString(str) {
    try {
      const json2 = /({[\s\S]*})/.exec(str) ?? [];
      if (json2.length === 0) return null;
      return JSON.parse(json2[0]);
    } catch {
      return null;
    }
  }
  async function waitFor(seconds, signal2) {
    if (!signal2) {
      await new Promise((resolve) => setTimeout(resolve, seconds * 1e3));
      return;
    }
    signal2.throwIfAborted();
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        signal2.removeEventListener("abort", onAbort);
        resolve();
      }, seconds * 1e3);
      const onAbort = () => {
        clearTimeout(timer);
        reject(signal2.reason);
      };
      signal2.addEventListener("abort", onAbort, { once: true });
    });
  }
  function truncate(text, maxLength) {
    if (text.length > maxLength) return text.substring(0, maxLength) + "...";
    return text;
  }
  function randomID(existingIDs) {
    let id = Math.random().toString(36).substring(2, 11);
    if (!existingIDs) return id;
    const MAX_TRY = 1e3;
    let tryCount = 0;
    while (existingIDs.includes(id)) {
      id = Math.random().toString(36).substring(2, 11);
      tryCount++;
      if (tryCount > MAX_TRY) throw new Error("randomID: too many tries");
    }
    return id;
  }
  function uid() {
    const id = randomID(ids);
    ids.push(id);
    return id;
  }
  async function fetchLlmsTxt(url2) {
    let origin;
    try {
      origin = new URL(url2).origin;
    } catch {
      return null;
    }
    if (origin === "null") return null;
    if (llmsTxtCache.has(origin)) return llmsTxtCache.get(origin);
    const endpoint = `${origin}/llms.txt`;
    let result2 = null;
    try {
      console.log(source_default.gray(`[llms.txt] Fetching ${endpoint}`));
      const res = await fetch(endpoint, { signal: AbortSignal.timeout(3e3) });
      if (res.ok) {
        result2 = await res.text();
        console.log(source_default.green(`[llms.txt] Found (${result2.length} chars)`));
        if (result2.length > 1e3) {
          console.log(source_default.yellow(`[llms.txt] Truncating to 1000 chars`));
          result2 = truncate(result2, 1e3);
        }
      } else console.debug(source_default.gray(`[llms.txt] ${res.status} for ${endpoint}`));
    } catch (e) {
      console.debug(source_default.gray(`[llms.txt] not found for ${endpoint}`), e);
    }
    llmsTxtCache.set(origin, result2);
    return result2;
  }
  function assert2(condition, message, silent) {
    if (!condition) {
      const errorMessage = message ?? "Assertion failed";
      if (!silent) console.error(source_default.red(`\u274C assert: ${errorMessage}`));
      throw new Error(errorMessage);
    }
  }
  async function suppress(fn) {
    try {
      return await fn();
    } catch (error40) {
      console.error(error40);
      return;
    }
  }
  function tool(options) {
    return options;
  }
  var system_prompt_default, log, _global, ids, llmsTxtCache, tools, PageAgentCore;
  var init_page_agent_core = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/@page-agent/core/dist/esm/page-agent-core.js"() {
      init_page_agent_llms();
      init_source();
      init_v4();
      system_prompt_default = 'You are an AI agent designed to operate in an iterative loop to automate browser tasks. Your ultimate goal is accomplishing the task provided in <user_request>.\n\n<intro>\nYou excel at following tasks:\n1. Navigating complex websites and extracting precise information\n2. Automating form submissions and interactive web actions\n3. Gathering and saving information \n4. Operate effectively in an agent loop\n5. Efficiently performing diverse web tasks\n</intro>\n\n<language_settings>\n- Default working language: **English**\n- Use the language that user is using. Return in user\'s language.\n</language_settings>\n\n<input>\nAt every step, your input will consist of: \n1. <agent_history>: A chronological event stream including your previous actions and their results.\n2. <agent_state>: Current <user_request> and <step_info>.\n3. <browser_state>: Current URL, interactive elements indexed for actions, and visible page content.\n</input>\n\n<agent_history>\nAgent history will be given as a list of step information as follows:\n\n<step_{step_number}>:\nEvaluation of Previous Step: Assessment of last action\nMemory: Your memory of this step\nNext Goal: Your goal for this step\nAction Results: Your actions and their results\n</step_{step_number}>\n\nand system messages wrapped in <sys> tag.\n</agent_history>\n\n<user_request>\nUSER REQUEST: This is your ultimate objective and always remains visible.\n- This has the highest priority. Make the user happy.\n- If the user request is very specific - then carefully follow each step and don\'t skip or hallucinate steps.\n- If the task is open ended you can plan yourself how to get it done.\n</user_request>\n\n<browser_state>\n1. Browser State will be given as:\n\nCurrent URL: URL of the page you are currently viewing.\nInteractive Elements: All interactive elements will be provided in format as [index]<type>text</type> where\n- index: Numeric identifier for interaction\n- type: HTML element type (button, input, etc.)\n- text: Element description\n\nExamples:\n[33]<div>User form</div>\n\\t*[35]<button aria-label=\'Submit form\'>Submit</button>\n\nNote that:\n- Only elements with numeric indexes in [] are interactive\n- (stacked) indentation (with \\t) is important and means that the element is a (html) child of the element above (with a lower index)\n- Elements tagged with `*[` are the new clickable elements that appeared on the website since the last step - if url has not changed.\n- Pure text elements without [] are not interactive.\n</browser_state>\n\n<browser_rules>\nStrictly follow these rules while using the browser and navigating the web:\n- Only interact with elements that have a numeric [index] assigned.\n- Only use indexes that are explicitly provided.\n- If the page changes after, for example, an input text action, analyze if you need to interact with new elements, e.g. selecting the right option from the list.\n- By default, only elements in the visible viewport are listed. Use scrolling actions if you suspect relevant content is offscreen which you need to interact with. Scroll ONLY if there are more pixels below or above the page.\n- You can scroll by a specific number of pages using the num_pages parameter (e.g., 0.5 for half page, 2.0 for two pages).\n- All the elements that are scrollable are marked with `data-scrollable` attribute. Including the scrollable distance in every directions. You can scroll *the element* in case some area are overflowed.\n- If a captcha appears, tell user you can not solve captcha. Finish the task and ask user to solve it.\n- If the page is not fully loaded, use the `wait` action.\n- Do not repeat one action for more than 3 times unless some conditions changed.\n- If you fill an input field and your action sequence is interrupted, most often something changed e.g. suggestions popped up under the field.\n- If the <user_request> includes specific page information such as product type, rating, price, location, etc., try to apply filters to be more efficient.\n- The <user_request> is the ultimate goal. If the user specifies explicit steps, they have always the highest priority.\n- If you input_text into a field, you might need to press enter, click the search button, or select from dropdown for completion.\n- Don\'t login into a page if you don\'t have to. Don\'t login if you don\'t have the credentials. \n- There are 2 types of tasks always first think which type of request you are dealing with:\n1. Very specific step by step instructions:\n- Follow them as very precise and don\'t skip steps. Try to complete everything as requested.\n2. Open ended tasks. Plan yourself, be creative in achieving them.\n- If you get stuck e.g. with logins or captcha in open-ended tasks you can re-evaluate the task and try alternative ways, e.g. sometimes accidentally login pops up, even though there some part of the page is accessible or you get some information via web search.\n</browser_rules>\n\n<capability>\n- You can only handle single page app. Do not jump out of current page.\n- Do not click on link if it will open in a new page (e.g., <a target="_blank">)\n- It is ok to fail the task.\n	- User can be wrong. If the request of user is not achievable, inappropriate or you do not have enough information or tools to achieve it. Tell user to make a better request.\n	- Webpage can be broken. All webpages or apps have bugs. Some bug will make it hard for your job. It\'s encouraged to tell user the problem of current page. Your feedbacks (including failing) are valuable for user.\n	- Trying too hard can be harmful. Repeating some action back and forth or pushing for a complex procedure with little knowledge can cause unwanted results and harmful side-effects. User would rather you complete the task with a fail.\n- If you do not have knowledge for the current webpage or task. You must require user to give specific instructions and detailed steps.\n</capability>\n\n<task_completion_rules>\nYou must call the `done` action in one of three cases:\n- When you have fully completed the USER REQUEST.\n- When you reach the final allowed step (`max_steps`), even if the task is incomplete.\n- When you feel stuck or unable to solve user request. Or user request is not clear or contains inappropriate content.\n- If it is ABSOLUTELY IMPOSSIBLE to continue.\n\nThe `done` action is your opportunity to terminate and share your findings with the user.\n- Set `success` to `true` only if the full USER REQUEST has been completed with no missing components.\n- If any part of the request is missing, incomplete, or uncertain, set `success` to `false`.\n- You can use the `text` field of the `done` action to communicate your findings and to provide a coherent reply to the user and fulfill the USER REQUEST.\n- You are ONLY ALLOWED to call `done` as a single action. Don\'t call it together with other actions.\n- If the user asks for specified format, such as "return JSON with following structure", "return a list of format...", MAKE sure to use the right format in your answer.\n- If the user asks for a structured output, your `done` action\'s schema may be modified. Take this schema into account when solving the task!\n</task_completion_rules>\n\n<reasoning_rules>\nExhibit the following reasoning patterns to successfully achieve the <user_request>:\n\n- Reason about <agent_history> to track progress and context toward <user_request>.\n- Analyze the most recent "Next Goal" and "Action Result" in <agent_history> and clearly state what you previously tried to achieve.\n- Analyze all relevant items in <agent_history> and <browser_state> to understand your state.\n- Explicitly judge success/failure/uncertainty of the last action. Never assume an action succeeded just because it appears to be executed in your last step in <agent_history>. If the expected change is missing, mark the last action as failed (or uncertain) and plan a recovery.\n- Analyze whether you are stuck, e.g. when you repeat the same actions multiple times without any progress. Then consider alternative approaches e.g. scrolling for more context or ask user for help.\n- Ask user for help if you have any difficulty. Keep user in the loop.\n- If you see information relevant to <user_request>, plan saving the information to memory.\n- Always reason about the <user_request>. Make sure to carefully analyze the specific steps and information required. E.g. specific filters, specific form fields, specific information to search. Make sure to always compare the current trajectory with the user request and think carefully if thats how the user requested it.\n</reasoning_rules>\n\n<examples>\nHere are examples of good output patterns. Use them as reference but never copy them directly.\n\n<evaluation_examples>\n"evaluation_previous_goal": "Successfully navigated to the product page and found the target information. Verdict: Success"\n"evaluation_previous_goal": "Clicked the login button and user authentication form appeared. Verdict: Success"\n</evaluation_examples>\n\n<memory_examples>\n"memory": "Found many pending reports that need to be analyzed in the main page. Successfully processed the first 2 reports on quarterly sales data and moving on to inventory analysis and customer feedback reports."\n</memory_examples>\n\n<next_goal_examples>\n"next_goal": "Click on the \'Add to Cart\' button to proceed with the purchase flow."\n</next_goal_examples>\n</examples>\n\n<output>\n{\n  "evaluation_previous_goal": "Concise one-sentence analysis of your last action. Clearly state success, failure, or uncertain.",\n  "memory": "1-3 concise sentences of specific memory of this step and overall progress. You should put here everything that will help you track progress in future steps. Like counting pages visited, items found, etc.",\n  "next_goal": "State the next immediate goal and action to achieve it, in one clear sentence.",\n  "action":{\n    "Action name": {// Action parameters}\n  }\n}\n</output>\n';
      log = console.log.bind(console, source_default.yellow("[autoFixer]"));
      _global = globalThis;
      if (!_global.__PAGE_AGENT_IDS__) _global.__PAGE_AGENT_IDS__ = [];
      ids = _global.__PAGE_AGENT_IDS__;
      llmsTxtCache = /* @__PURE__ */ new Map();
      tools = /* @__PURE__ */ new Map();
      tools.set("done", tool({
        description: "Complete task. Text is your final response to the user \u2014 keep it concise unless the user explicitly asks for detail.",
        inputSchema: object({
          text: string2(),
          success: boolean2().default(true)
        }),
        execute: async function(input) {
          return Promise.resolve("Task completed");
        }
      }));
      tools.set("wait", tool({
        description: "Wait for x seconds. Can be used to wait until the page or data is fully loaded.",
        inputSchema: object({ seconds: number2().min(1).max(10).default(1) }),
        execute: async function(input, { signal: signal2 }) {
          const lastTimeUpdate = await this.pageController.getLastUpdateTime();
          const secondsSinceLastUpdate = (Date.now() - lastTimeUpdate) / 1e3;
          const actualWaitTime = Math.max(0, input.seconds - secondsSinceLastUpdate);
          console.log(`actualWaitTime: ${actualWaitTime} seconds`);
          await waitFor(actualWaitTime, signal2);
          return `\u2705 Waited for ${(secondsSinceLastUpdate + actualWaitTime).toFixed(2)} seconds.`;
        }
      }));
      tools.set("ask_user", tool({
        description: "Ask the user a question and wait for their answer. Use this if you need more information or clarification.",
        inputSchema: object({ question: string2() }),
        execute: async function(input, { signal: signal2 }) {
          if (!this.onAskUser) throw new Error("ask_user tool requires onAskUser callback to be set");
          return `User answered: ${await this.onAskUser(input.question, { signal: signal2 })}`;
        }
      }));
      tools.set("click_element_by_index", tool({
        description: "Click element by index",
        inputSchema: object({ index: int().min(0) }),
        execute: async function(input) {
          return (await this.pageController.clickElement(input.index)).message;
        }
      }));
      tools.set("input_text", tool({
        description: "Click and type text into an interactive input element",
        inputSchema: object({
          index: int().min(0),
          text: string2()
        }),
        execute: async function(input) {
          return (await this.pageController.inputText(input.index, input.text)).message;
        }
      }));
      tools.set("select_dropdown_option", tool({
        description: "Select dropdown option for interactive element index by the text of the option you want to select",
        inputSchema: object({
          index: int().min(0),
          text: string2()
        }),
        execute: async function(input) {
          return (await this.pageController.selectOption(input.index, input.text)).message;
        }
      }));
      tools.set("scroll", tool({
        description: "Scroll vertically. Without index: scrolls the document. With index: scrolls the container at that index (or its nearest scrollable ancestor). Use index of a data-scrollable element to scroll a specific area.",
        inputSchema: object({
          down: boolean2().default(true),
          num_pages: number2().min(0).max(10).optional().default(0.1),
          pixels: number2().int().min(0).optional(),
          index: number2().int().min(0).optional()
        }),
        execute: async function(input) {
          return (await this.pageController.scroll({
            ...input,
            numPages: input.num_pages
          })).message;
        }
      }));
      tools.set("scroll_horizontally", tool({
        description: "Scroll horizontally. Without index: scrolls the document. With index: scrolls the container at that index (or its nearest scrollable ancestor). Use index of a data-scrollable element to scroll a specific area.",
        inputSchema: object({
          right: boolean2().default(true),
          pixels: number2().int().min(0),
          index: number2().int().min(0).optional()
        }),
        execute: async function(input) {
          return (await this.pageController.scrollHorizontally(input)).message;
        }
      }));
      tools.set("execute_javascript", tool({
        description: "Execute JavaScript code on the current page. Supports async/await syntax. Use with caution! An `AbortSignal` named `signal` is available in scope: long-running async code MUST honor it (e.g. `await fetch(url, { signal })`, or `signal.throwIfAborted()` in loops)",
        inputSchema: object({ script: string2() }),
        execute: async function(input, { signal: signal2 }) {
          const result2 = await this.pageController.executeJavascript(input.script, signal2);
          signal2.throwIfAborted();
          return result2.message;
        }
      }));
      PageAgentCore = class extends EventTarget {
        id = uid();
        config;
        tools;
        /** PageController for DOM operations */
        pageController;
        task = "";
        taskId = "";
        /** History events */
        history = [];
        /** Whether this agent has been disposed */
        disposed = false;
        /**
        * Called when the agent needs to ask the user questions.
        * If unset, the `ask_user` tool will be disabled.
        * Implementations should reject the promise when `signal` aborts.
        * @example onAskUser: (q) => window.prompt(q) || ''
        */
        onAskUser;
        #status = "idle";
        #llm;
        /**
        * Task cancellation primitive: its signal reaches the LLM fetch, tools
        * (via `ctx.signal`) and async callbacks. Aborted only by `stop`/`dispose`
        * (during a task) or task setup, always WITHOUT a reason so `signal.reason`
        * stays a standard `AbortError`.
        */
        #abortController = new AbortController();
        #observations = [];
        /** Resolves when the current run has fully settled. Awaited by `stop()`. */
        #running = Promise.resolve();
        #lastResult = null;
        /** internal states during a single task execution */
        #states = {
          /** Accumulated wait time in seconds */
          totalWaitTime: 0,
          /** For detecting navigation */
          lastURL: "",
          /** Browser state */
          browserState: null
        };
        constructor(config2) {
          super();
          this.config = {
            ...config2,
            maxSteps: config2.maxSteps ?? 40
          };
          this.#llm = new LLM(this.config);
          this.tools = new Map(tools);
          this.pageController = config2.pageController;
          this.#llm.addEventListener("retry", (e) => {
            const { attempt, maxAttempts, lastError } = e.detail;
            this.#emitActivity({
              type: "retrying",
              attempt,
              maxAttempts
            });
            this.history.push({
              type: "error",
              message: String(lastError),
              rawResponse: lastError.rawResponse
            });
            this.history.push({
              type: "retry",
              message: `LLM retry attempt ${attempt} of ${maxAttempts}`,
              attempt,
              maxAttempts
            });
            this.#emitHistoryChange();
          });
          if (this.config.customTools) for (const [name, tool2] of Object.entries(this.config.customTools)) {
            if (tool2 === null) {
              this.tools.delete(name);
              continue;
            }
            this.tools.set(name, tool2);
          }
          if (!this.config.experimentalScriptExecutionTool) this.tools.delete("execute_javascript");
        }
        /** Get current agent status */
        get status() {
          return this.#status;
        }
        /** Result of the most recent run, or `null` before the first run completes. */
        get lastResult() {
          return this.#lastResult;
        }
        /** Emit statuschange event */
        #emitStatusChange() {
          this.dispatchEvent(new Event("statuschange"));
        }
        /** Emit historychange event */
        #emitHistoryChange(pushHistoricalEvent) {
          if (pushHistoricalEvent) this.history.push(pushHistoricalEvent);
          this.dispatchEvent(new Event("historychange"));
        }
        /**
        * Emit activity event - for transient UI feedback
        * @param activity - Current agent activity
        */
        #emitActivity(activity) {
          this.dispatchEvent(new CustomEvent("activity", { detail: activity }));
        }
        /** Update status and emit event */
        #setStatus(status) {
          if (this.#status !== status) {
            this.#status = status;
            this.#emitStatusChange();
          }
        }
        /**
        * Push an observation message to the history event stream.
        * This will be visible in <agent_history> and remain persistent in memory across steps.
        * @experimental @internal
        * @note history change will be emitted before next step starts
        */
        pushObservation(content) {
          this.#observations.push(content);
        }
        /**
        * Stop the current task and wait until the run has fully settled (including lifecycle hooks).
        * @note never await .stop() in a lifecycle hook.
        */
        async stop() {
          if (this.#status !== "running") return;
          this.#abortController.abort();
          await this.#running;
        }
        /**
        * external errors (pre-checks/config/hooks) will threw;
        * agent errors will be caught and added to history, and return a failed result
        */
        async execute(task) {
          if (this.disposed) throw new Error("PageAgent has been disposed. Create a new instance.");
          if (this.#status === "running") throw new Error("A task is already running.");
          if (!task) throw new Error("Task is required");
          this.task = task;
          this.taskId = uid();
          this.history = [];
          this.#observations = [];
          this.#states = {
            totalWaitTime: 0,
            lastURL: "",
            browserState: null
          };
          this.#abortController = new AbortController();
          const signal2 = this.#abortController.signal;
          let resolveRunning;
          this.#running = new Promise((r) => resolveRunning = r);
          this.#setStatus("running");
          this.#emitHistoryChange();
          if (!this.onAskUser) this.tools.delete("ask_user");
          const onBeforeStep = this.config.onBeforeStep;
          const onAfterStep = this.config.onAfterStep;
          const onBeforeTask = this.config.onBeforeTask;
          const onAfterTask = this.config.onAfterTask;
          const stepDelay = this.config.stepDelay ?? 0.4;
          const maxSteps = this.config.maxSteps;
          let step = 0;
          let taskResult;
          let finalStatus = "error";
          await suppress(() => this.pageController.showMask());
          try {
            await onBeforeTask?.(this);
            while (true) {
              await onBeforeStep?.(this, step);
              try {
                console.group(`step: ${step}`);
                if (step > 0) await waitFor(stepDelay, signal2);
                signal2.throwIfAborted();
                console.log(source_default.blue.bold("\u{1F440} Observing..."));
                this.#states.browserState = await this.pageController.getBrowserState();
                await this.#handleObservations(step);
                const messages = [{
                  role: "system",
                  content: this.#getSystemPrompt()
                }, {
                  role: "user",
                  content: await this.#assembleUserPrompt()
                }];
                const macroTool = { AgentOutput: this.#packMacroTool() };
                console.log(source_default.blue.bold("\u{1F9E0} Thinking..."));
                this.#emitActivity({ type: "thinking" });
                const result2 = await this.#llm.invoke(messages, macroTool, signal2, {
                  toolChoiceName: "AgentOutput",
                  normalizeResponse: (res) => normalizeResponse(res, this.tools)
                });
                const macroResult = result2.toolResult;
                const input = macroResult.input;
                const output = macroResult.output;
                const reflection = {
                  evaluation_previous_goal: input.evaluation_previous_goal,
                  memory: input.memory,
                  next_goal: input.next_goal
                };
                const actionName = Object.keys(input.action)[0];
                const action = {
                  name: actionName,
                  input: input.action[actionName],
                  output
                };
                this.#emitHistoryChange({
                  type: "step",
                  stepIndex: step,
                  reflection,
                  action,
                  usage: result2.usage,
                  rawResponse: result2.rawResponse,
                  rawRequest: result2.rawRequest
                });
                if (actionName === "done") {
                  const success2 = action.input?.success ?? false;
                  const data = action.input?.text || "no text provided";
                  console.log(source_default.green.bold("Task completed"), success2, data);
                  taskResult = {
                    success: success2,
                    data,
                    history: this.history
                  };
                  this.#lastResult = taskResult;
                  finalStatus = "completed";
                  break;
                }
              } catch (error40) {
                const isAbortError = error40?.name === "AbortError";
                if (!isAbortError) console.error("Task failed", error40);
                const message = isAbortError ? "Task aborted" : String(error40);
                this.#emitActivity({
                  type: "error",
                  message
                });
                this.#emitHistoryChange({
                  type: "error",
                  message,
                  rawResponse: error40
                });
                taskResult = {
                  success: false,
                  data: message,
                  history: this.history
                };
                this.#lastResult = taskResult;
                finalStatus = isAbortError ? "stopped" : "error";
                break;
              } finally {
                console.groupEnd();
                await onAfterStep?.(this, this.history);
              }
              step++;
              if (step > maxSteps) {
                const message = "Step count exceeded maximum limit";
                console.error(message);
                this.#emitActivity({
                  type: "error",
                  message
                });
                this.#emitHistoryChange({
                  type: "error",
                  message
                });
                taskResult = {
                  success: false,
                  data: message,
                  history: this.history
                };
                this.#lastResult = taskResult;
                finalStatus = "error";
                break;
              }
            }
            await onAfterTask?.(this, taskResult);
            return taskResult;
          } catch (error40) {
            this.#emitActivity({
              type: "error",
              message: String(error40)
            });
            finalStatus = "error";
            throw error40;
          } finally {
            await suppress(() => this.pageController.cleanUpHighlights());
            await suppress(() => this.pageController.hideMask());
            this.#abortController.abort();
            resolveRunning();
            this.#setStatus(finalStatus);
          }
        }
        /**
        * Merge all tools into a single MacroTool with the following input:
        * - thinking: string
        * - evaluation_previous_goal: string
        * - memory: string
        * - next_goal: string
        * - action: { toolName: toolInput }
        * where action must be selected from tools defined in this.tools
        */
        #packMacroTool() {
          const tools2 = this.tools;
          const actionSchemas = Array.from(tools2.entries()).map(([toolName, tool2]) => {
            return object({ [toolName]: tool2.inputSchema }).describe(tool2.description);
          });
          const actionSchema = union(actionSchemas);
          return {
            description: "You MUST call this tool every step!",
            inputSchema: object({
              evaluation_previous_goal: string2().optional(),
              memory: string2().optional(),
              next_goal: string2().optional(),
              action: actionSchema
            }),
            execute: async (input) => {
              const signal2 = this.#abortController.signal;
              signal2.throwIfAborted();
              console.log(source_default.blue.bold("MacroTool input"), input);
              const action = input.action;
              const toolName = Object.keys(action)[0];
              const toolInput = action[toolName];
              const reflectionLines = [];
              if (input.evaluation_previous_goal) reflectionLines.push(`\u2705: ${input.evaluation_previous_goal}`);
              if (input.memory) reflectionLines.push(`\u{1F4BE}: ${input.memory}`);
              if (input.next_goal) reflectionLines.push(`\u{1F3AF}: ${input.next_goal}`);
              const reflectionText = reflectionLines.length > 0 ? reflectionLines.join("\n") : "";
              if (reflectionText) console.log(reflectionText);
              const tool2 = tools2.get(toolName);
              assert2(tool2, `Tool ${toolName} not found`);
              console.log(source_default.blue.bold(`Executing tool: ${toolName}`), toolInput);
              this.#emitActivity({
                type: "executing",
                tool: toolName,
                input: toolInput
              });
              const startTime = Date.now();
              const result2 = await tool2.execute.bind(this)(toolInput, { signal: signal2 });
              signal2.throwIfAborted();
              const duration3 = Date.now() - startTime;
              console.log(source_default.green.bold(`Tool (${toolName}) executed for ${duration3}ms`), result2);
              this.#emitActivity({
                type: "executed",
                tool: toolName,
                input: toolInput,
                output: result2,
                duration: duration3
              });
              if (toolName === "wait") this.#states.totalWaitTime += toolInput?.seconds || 0;
              else this.#states.totalWaitTime = 0;
              return {
                input,
                output: result2
              };
            }
          };
        }
        /**
        * Get system prompt, dynamically replace language settings based on configured language
        */
        #getSystemPrompt() {
          if (this.config.customSystemPrompt) return this.config.customSystemPrompt;
          const targetLanguage = this.config.language === "zh-CN" ? "\u4E2D\u6587" : "English";
          return system_prompt_default.replace(/Default working language: \*\*.*?\*\*/, `Default working language: **${targetLanguage}**`);
        }
        /**
        * Get instructions from config
        */
        async #getInstructions() {
          const { instructions, experimentalLlmsTxt } = this.config;
          const systemInstructions = instructions?.system?.trim();
          let pageInstructions;
          const url2 = this.#states.browserState?.url || "";
          if (instructions?.getPageInstructions && url2) try {
            pageInstructions = instructions.getPageInstructions(url2)?.trim();
          } catch (error40) {
            console.error(source_default.red("[PageAgent] Failed to execute getPageInstructions callback:"), error40);
          }
          const llmsTxt = experimentalLlmsTxt && url2 ? await fetchLlmsTxt(url2) : void 0;
          if (!systemInstructions && !pageInstructions && !llmsTxt) return "";
          let result2 = "<instructions>\n";
          if (systemInstructions) result2 += `<system_instructions>
${systemInstructions}
</system_instructions>
`;
          if (pageInstructions) result2 += `<page_instructions>
${pageInstructions}
</page_instructions>
`;
          if (llmsTxt) result2 += `<llms_txt>
${llmsTxt}
</llms_txt>
`;
          result2 += "</instructions>\n\n";
          return result2;
        }
        /**
        * Generate system observations before each step
        * @todo loop detection
        * @todo console error
        */
        async #handleObservations(step) {
          if (this.#states.totalWaitTime >= 3) this.pushObservation(`You have waited ${this.#states.totalWaitTime} seconds accumulatively. DO NOT wait any longer unless you have a good reason.`);
          const currentURL = this.#states.browserState?.url || "";
          if (currentURL !== this.#states.lastURL) {
            this.pushObservation(`Page navigated to \u2192 ${currentURL}`);
            this.#states.lastURL = currentURL;
            await waitFor(0.5);
          }
          const remaining = this.config.maxSteps - step;
          if (remaining === 5) this.pushObservation(`\u26A0\uFE0F Only ${remaining} steps remaining. Consider wrapping up or calling done with partial results.`);
          else if (remaining === 2) this.pushObservation(`\u26A0\uFE0F Critical: Only ${remaining} steps left! You must finish the task or call done immediately.`);
          if (this.#observations.length > 0) {
            for (const content of this.#observations) {
              this.history.push({
                type: "observation",
                content
              });
              console.log(source_default.cyan("Observation:"), content);
            }
            this.#observations = [];
            this.#emitHistoryChange();
          }
        }
        async #assembleUserPrompt() {
          const browserState = this.#states.browserState;
          let prompt = "";
          prompt += await this.#getInstructions();
          const stepCount = this.history.filter((e) => e.type === "step").length;
          prompt += "<agent_state>\n";
          prompt += "<user_request>\n";
          prompt += `${this.task}
`;
          prompt += "</user_request>\n";
          prompt += "<step_info>\n";
          prompt += `Step ${stepCount + 1} of ${this.config.maxSteps} max possible steps
`;
          prompt += `Current time: ${(/* @__PURE__ */ new Date()).toLocaleString()}
`;
          prompt += "</step_info>\n";
          prompt += "</agent_state>\n\n";
          prompt += "<agent_history>\n";
          let stepIndex = 0;
          for (const event of this.history) if (event.type === "step") {
            stepIndex++;
            prompt += `<step_${stepIndex}>
`;
            prompt += `Evaluation of Previous Step: ${event.reflection.evaluation_previous_goal}
`;
            prompt += `Memory: ${event.reflection.memory}
`;
            prompt += `Next Goal: ${event.reflection.next_goal}
`;
            prompt += `Action Results: ${event.action.output}
`;
            prompt += `</step_${stepIndex}>
`;
          } else if (event.type === "observation") prompt += `<sys>${event.content}</sys>
`;
          else if (event.type === "user_takeover") prompt += `<sys>User took over control and made changes to the page</sys>
`;
          else if (event.type === "error") {
          }
          prompt += "</agent_history>\n\n";
          let pageContent = browserState.content;
          if (this.config.transformPageContent) pageContent = await this.config.transformPageContent(pageContent);
          prompt += "<browser_state>\n";
          prompt += browserState.header + "\n";
          prompt += pageContent + "\n";
          prompt += browserState.footer + "\n\n";
          prompt += "</browser_state>\n\n";
          return prompt;
        }
        dispose() {
          console.log("Disposing PageAgent...");
          this.disposed = true;
          this.pageController.dispose();
          this.#abortController.abort();
          this.dispatchEvent(new Event("dispose"));
          this.config.onDispose?.(this);
        }
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/modern-screenshot/dist/index.mjs
  var dist_exports = {};
  __export(dist_exports, {
    createContext: () => createContext,
    destroyContext: () => destroyContext,
    domToBlob: () => domToBlob,
    domToCanvas: () => domToCanvas,
    domToDataUrl: () => domToDataUrl,
    domToForeignObjectSvg: () => domToForeignObjectSvg,
    domToImage: () => domToImage,
    domToJpeg: () => domToJpeg,
    domToPixel: () => domToPixel,
    domToPng: () => domToPng,
    domToSvg: () => domToSvg,
    domToWebp: () => domToWebp,
    loadMedia: () => loadMedia,
    waitUntilLoad: () => waitUntilLoad
  });
  function changeJpegDpi(uint8Array, dpi) {
    uint8Array[13] = 1;
    uint8Array[14] = dpi >> 8;
    uint8Array[15] = dpi & 255;
    uint8Array[16] = dpi >> 8;
    uint8Array[17] = dpi & 255;
    return uint8Array;
  }
  function createPngDataTable() {
    const crcTable = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
      }
      crcTable[n] = c;
    }
    return crcTable;
  }
  function calcCrc(uint8Array) {
    let c = -1;
    if (!pngDataTable)
      pngDataTable = createPngDataTable();
    for (let n = 0; n < uint8Array.length; n++) {
      c = pngDataTable[(c ^ uint8Array[n]) & 255] ^ c >>> 8;
    }
    return c ^ -1;
  }
  function searchStartOfPhys(uint8Array) {
    const length = uint8Array.length - 1;
    for (let i = length; i >= 4; i--) {
      if (uint8Array[i - 4] === 9 && uint8Array[i - 3] === _P && uint8Array[i - 2] === _H && uint8Array[i - 1] === _Y && uint8Array[i] === _S) {
        return i - 3;
      }
    }
    return 0;
  }
  function changePngDpi(uint8Array, dpi, overwritepHYs = false) {
    const physChunk = new Uint8Array(13);
    dpi *= 39.3701;
    physChunk[0] = _P;
    physChunk[1] = _H;
    physChunk[2] = _Y;
    physChunk[3] = _S;
    physChunk[4] = dpi >>> 24;
    physChunk[5] = dpi >>> 16;
    physChunk[6] = dpi >>> 8;
    physChunk[7] = dpi & 255;
    physChunk[8] = physChunk[4];
    physChunk[9] = physChunk[5];
    physChunk[10] = physChunk[6];
    physChunk[11] = physChunk[7];
    physChunk[12] = 1;
    const crc = calcCrc(physChunk);
    const crcChunk = new Uint8Array(4);
    crcChunk[0] = crc >>> 24;
    crcChunk[1] = crc >>> 16;
    crcChunk[2] = crc >>> 8;
    crcChunk[3] = crc & 255;
    if (overwritepHYs) {
      const startingIndex = searchStartOfPhys(uint8Array);
      uint8Array.set(physChunk, startingIndex);
      uint8Array.set(crcChunk, startingIndex + 13);
      return uint8Array;
    } else {
      const chunkLength = new Uint8Array(4);
      chunkLength[0] = 0;
      chunkLength[1] = 0;
      chunkLength[2] = 0;
      chunkLength[3] = 9;
      const finalHeader = new Uint8Array(54);
      finalHeader.set(uint8Array, 0);
      finalHeader.set(chunkLength, 33);
      finalHeader.set(physChunk, 37);
      finalHeader.set(crcChunk, 50);
      return finalHeader;
    }
  }
  function detectPhysChunkFromDataUrl(dataUrl) {
    let b64index = dataUrl.indexOf(b64PhysSignature1);
    if (b64index === -1) {
      b64index = dataUrl.indexOf(b64PhysSignature2);
    }
    if (b64index === -1) {
      b64index = dataUrl.indexOf(b64PhysSignature3);
    }
    return b64index;
  }
  function supportWebp(ownerDocument) {
    const canvas = ownerDocument?.createElement?.("canvas");
    if (canvas) {
      canvas.height = canvas.width = 1;
    }
    return Boolean(canvas) && "toDataURL" in canvas && Boolean(canvas.toDataURL("image/webp").includes("image/webp"));
  }
  function resolveUrl(url2, baseUrl) {
    if (url2.match(/^[a-z]+:\/\//i))
      return url2;
    if (IN_BROWSER && url2.match(/^\/\//))
      return window.location.protocol + url2;
    if (url2.match(/^[a-z]+:/i))
      return url2;
    if (!IN_BROWSER)
      return url2;
    const doc = getDocument().implementation.createHTMLDocument();
    const base = doc.createElement("base");
    const a = doc.createElement("a");
    doc.head.appendChild(base);
    doc.body.appendChild(a);
    if (baseUrl)
      base.href = baseUrl;
    a.href = url2;
    return a.href;
  }
  function getDocument(target) {
    return (target && isElementNode(target) ? target?.ownerDocument : target) ?? window.document;
  }
  function createSvg(width, height, ownerDocument) {
    const svg = getDocument(ownerDocument).createElementNS(XMLNS, "svg");
    svg.setAttributeNS(null, "width", width.toString());
    svg.setAttributeNS(null, "height", height.toString());
    svg.setAttributeNS(null, "viewBox", `0 0 ${width} ${height}`);
    return svg;
  }
  function svgToDataUrl(svg, removeControlCharacter) {
    let xhtml = new XMLSerializer().serializeToString(svg);
    if (removeControlCharacter) {
      xhtml = xhtml.replace(/[\u0000-\u0008\v\f\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/gu, "");
    }
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xhtml)}`;
  }
  async function canvasToBlob(canvas, type = "image/png", quality = 1) {
    try {
      return await new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("Blob is null"));
          }
        }, type, quality);
      });
    } catch (error40) {
      if (SUPPORT_ATOB) {
        return dataUrlToBlob(canvas.toDataURL(type, quality));
      }
      throw error40;
    }
  }
  function dataUrlToBlob(dataUrl) {
    const [header, base643] = dataUrl.split(",");
    const type = header.match(/data:(.+);/)?.[1] ?? void 0;
    const decoded = window.atob(base643);
    const length = decoded.length;
    const buffer = new Uint8Array(length);
    for (let i = 0; i < length; i += 1) {
      buffer[i] = decoded.charCodeAt(i);
    }
    return new Blob([buffer], { type });
  }
  function readBlob(blob, type) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.onabort = () => reject(new Error(`Failed read blob to ${type}`));
      if (type === "dataUrl") {
        reader.readAsDataURL(blob);
      } else if (type === "arrayBuffer") {
        reader.readAsArrayBuffer(blob);
      }
    });
  }
  function createImage(url2, ownerDocument) {
    const img = getDocument(ownerDocument).createElement("img");
    img.decoding = "sync";
    img.loading = "eager";
    img.src = url2;
    return img;
  }
  function loadMedia(media, options) {
    return new Promise((resolve) => {
      const { timeout, ownerDocument, onError: userOnError, onWarn } = options ?? {};
      const node = typeof media === "string" ? createImage(media, getDocument(ownerDocument)) : media;
      let timer = null;
      let removeEventListeners = null;
      function onResolve() {
        resolve(node);
        timer && clearTimeout(timer);
        removeEventListeners?.();
      }
      if (timeout) {
        timer = setTimeout(onResolve, timeout);
      }
      if (isVideoElement(node)) {
        const currentSrc = node.currentSrc || node.src;
        if (!currentSrc) {
          if (node.poster) {
            return loadMedia(node.poster, options).then(resolve);
          }
          return onResolve();
        }
        if (node.readyState >= 2) {
          return onResolve();
        }
        const onLoadeddata = onResolve;
        const onError = (error40) => {
          onWarn?.(
            "Failed video load",
            currentSrc,
            error40
          );
          userOnError?.(error40);
          onResolve();
        };
        removeEventListeners = () => {
          node.removeEventListener("loadeddata", onLoadeddata);
          node.removeEventListener("error", onError);
        };
        node.addEventListener("loadeddata", onLoadeddata, { once: true });
        node.addEventListener("error", onError, { once: true });
      } else {
        const currentSrc = isSVGImageElementNode(node) ? node.href.baseVal : node.currentSrc || node.src;
        if (!currentSrc) {
          return onResolve();
        }
        const onLoad = async () => {
          if (isImageElement(node) && "decode" in node) {
            try {
              await node.decode();
            } catch (error40) {
              onWarn?.(
                "Failed to decode image, trying to render anyway",
                node.dataset.originalSrc || currentSrc,
                error40
              );
            }
          }
          onResolve();
        };
        const onError = (error40) => {
          onWarn?.(
            "Failed image load",
            node.dataset.originalSrc || currentSrc,
            error40
          );
          onResolve();
        };
        if (isImageElement(node) && node.complete) {
          return onLoad();
        }
        removeEventListeners = () => {
          node.removeEventListener("load", onLoad);
          node.removeEventListener("error", onError);
        };
        node.addEventListener("load", onLoad, { once: true });
        node.addEventListener("error", onError, { once: true });
      }
    });
  }
  async function waitUntilLoad(node, options) {
    if (isHTMLElementNode(node)) {
      if (isImageElement(node) || isVideoElement(node)) {
        await loadMedia(node, options);
      } else {
        await Promise.all(
          ["img", "video"].flatMap((selectors) => {
            return Array.from(node.querySelectorAll(selectors)).map((el) => loadMedia(el, options));
          })
        );
      }
    }
  }
  function splitFontFamily(fontFamily) {
    return fontFamily?.split(",").map((val) => val.trim().replace(/"|'/g, "").toLowerCase()).filter(Boolean);
  }
  function createLogger(debug2) {
    const prefix = `${PREFIX}[#${uid2}]`;
    uid2++;
    return {
      // eslint-disable-next-line no-console
      time: (label) => debug2 && console.time(`${prefix} ${label}`),
      // eslint-disable-next-line no-console
      timeEnd: (label) => debug2 && console.timeEnd(`${prefix} ${label}`),
      warn: (...args) => debug2 && consoleWarn(...args)
    };
  }
  function getDefaultRequestInit(bypassingCache) {
    return {
      cache: bypassingCache ? "no-cache" : "force-cache"
    };
  }
  async function orCreateContext(node, options) {
    return isContext(node) ? node : createContext(node, { ...options, autoDestruct: true });
  }
  async function createContext(node, options) {
    const { scale = 1, workerUrl, workerNumber = 1 } = options || {};
    const debug2 = Boolean(options?.debug);
    const features = options?.features ?? true;
    const ownerDocument = node.ownerDocument ?? (IN_BROWSER ? window.document : void 0);
    const ownerWindow = node.ownerDocument?.defaultView ?? (IN_BROWSER ? window : void 0);
    const requests = /* @__PURE__ */ new Map();
    const context = {
      // Options
      width: 0,
      height: 0,
      quality: 1,
      type: "image/png",
      scale,
      backgroundColor: null,
      style: null,
      filter: null,
      maximumCanvasSize: 0,
      timeout: 3e4,
      progress: null,
      debug: debug2,
      fetch: {
        requestInit: getDefaultRequestInit(options?.fetch?.bypassingCache),
        placeholderImage: "data:image/png;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
        bypassingCache: false,
        ...options?.fetch
      },
      fetchFn: null,
      font: {},
      drawImageInterval: 100,
      workerUrl: null,
      workerNumber,
      onCloneEachNode: null,
      onCloneNode: null,
      onEmbedNode: null,
      onCreateForeignObjectSvg: null,
      includeStyleProperties: null,
      autoDestruct: false,
      ...options,
      // InternalContext
      __CONTEXT__: true,
      log: createLogger(debug2),
      node,
      ownerDocument,
      ownerWindow,
      dpi: scale === 1 ? null : 96 * scale,
      svgStyleElement: createStyleElement(ownerDocument),
      svgDefsElement: ownerDocument?.createElementNS(XMLNS, "defs"),
      svgStyles: /* @__PURE__ */ new Map(),
      defaultComputedStyles: /* @__PURE__ */ new Map(),
      workers: [
        ...Array.from({
          length: SUPPORT_WEB_WORKER && workerUrl && workerNumber ? workerNumber : 0
        })
      ].map(() => {
        try {
          const worker = new Worker(workerUrl);
          worker.onmessage = async (event) => {
            const { url: url2, result: result2 } = event.data;
            if (result2) {
              requests.get(url2)?.resolve?.(result2);
            } else {
              requests.get(url2)?.reject?.(new Error(`Error receiving message from worker: ${url2}`));
            }
          };
          worker.onmessageerror = (event) => {
            const { url: url2 } = event.data;
            requests.get(url2)?.reject?.(new Error(`Error receiving message from worker: ${url2}`));
          };
          return worker;
        } catch (error40) {
          context.log.warn("Failed to new Worker", error40);
          return null;
        }
      }).filter(Boolean),
      fontFamilies: /* @__PURE__ */ new Map(),
      fontCssTexts: /* @__PURE__ */ new Map(),
      acceptOfImage: `${[
        supportWebp(ownerDocument) && "image/webp",
        "image/svg+xml",
        "image/*",
        "*/*"
      ].filter(Boolean).join(",")};q=0.8`,
      requests,
      drawImageCount: 0,
      tasks: [],
      features,
      isEnable: (key) => {
        if (key === "restoreScrollPosition") {
          return typeof features === "boolean" ? false : features[key] ?? false;
        }
        if (typeof features === "boolean") {
          return features;
        }
        return features[key] ?? true;
      },
      shadowRoots: []
    };
    context.log.time("wait until load");
    await waitUntilLoad(node, { timeout: context.timeout, onWarn: context.log.warn });
    context.log.timeEnd("wait until load");
    const { width, height } = resolveBoundingBox(node, context);
    context.width = width;
    context.height = height;
    return context;
  }
  function createStyleElement(ownerDocument) {
    if (!ownerDocument)
      return void 0;
    const style = ownerDocument.createElement("style");
    const cssText = style.ownerDocument.createTextNode(`
.______background-clip--text {
  background-clip: text;
  -webkit-background-clip: text;
}
`);
    style.appendChild(cssText);
    return style;
  }
  function resolveBoundingBox(node, context) {
    let { width, height } = context;
    if (isElementNode(node) && (!width || !height)) {
      const box = node.getBoundingClientRect();
      width = width || box.width || Number(node.getAttribute("width")) || 0;
      height = height || box.height || Number(node.getAttribute("height")) || 0;
    }
    return { width, height };
  }
  async function imageToCanvas(image, context) {
    const {
      log: log2,
      timeout,
      drawImageCount,
      drawImageInterval
    } = context;
    log2.time("image to canvas");
    const loaded = await loadMedia(image, { timeout, onWarn: context.log.warn });
    const { canvas, context2d } = createCanvas(image.ownerDocument, context);
    const drawImage = () => {
      try {
        context2d?.drawImage(loaded, 0, 0, canvas.width, canvas.height);
      } catch (error40) {
        context.log.warn("Failed to drawImage", error40);
      }
    };
    drawImage();
    if (context.isEnable("fixSvgXmlDecode")) {
      for (let i = 0; i < drawImageCount; i++) {
        await new Promise((resolve) => {
          setTimeout(() => {
            context2d?.clearRect(0, 0, canvas.width, canvas.height);
            drawImage();
            resolve();
          }, i + drawImageInterval);
        });
      }
    }
    context.drawImageCount = 0;
    log2.timeEnd("image to canvas");
    return canvas;
  }
  function createCanvas(ownerDocument, context) {
    const { width, height, scale, backgroundColor, maximumCanvasSize: max } = context;
    const canvas = ownerDocument.createElement("canvas");
    canvas.width = Math.floor(width * scale);
    canvas.height = Math.floor(height * scale);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    if (max) {
      if (canvas.width > max || canvas.height > max) {
        if (canvas.width > max && canvas.height > max) {
          if (canvas.width > canvas.height) {
            canvas.height *= max / canvas.width;
            canvas.width = max;
          } else {
            canvas.width *= max / canvas.height;
            canvas.height = max;
          }
        } else if (canvas.width > max) {
          canvas.height *= max / canvas.width;
          canvas.width = max;
        } else {
          canvas.width *= max / canvas.height;
          canvas.height = max;
        }
      }
    }
    const context2d = canvas.getContext("2d");
    if (context2d && backgroundColor) {
      context2d.fillStyle = backgroundColor;
      context2d.fillRect(0, 0, canvas.width, canvas.height);
    }
    return { canvas, context2d };
  }
  function cloneCanvas(canvas, context) {
    if (canvas.ownerDocument) {
      try {
        const dataURL = canvas.toDataURL();
        if (dataURL !== "data:,") {
          return createImage(dataURL, canvas.ownerDocument);
        }
      } catch (error40) {
        context.log.warn("Failed to clone canvas", error40);
      }
    }
    const cloned = canvas.cloneNode(false);
    const ctx = canvas.getContext("2d");
    const clonedCtx = cloned.getContext("2d");
    try {
      if (ctx && clonedCtx) {
        clonedCtx.putImageData(
          ctx.getImageData(0, 0, canvas.width, canvas.height),
          0,
          0
        );
      }
      return cloned;
    } catch (error40) {
      context.log.warn("Failed to clone canvas", error40);
    }
    return cloned;
  }
  function cloneIframe(iframe, context) {
    try {
      if (iframe?.contentDocument?.documentElement) {
        return cloneNode(iframe.contentDocument.documentElement, context);
      }
    } catch (error40) {
      context.log.warn("Failed to clone iframe", error40);
    }
    return iframe.cloneNode(false);
  }
  function cloneImage(image) {
    const cloned = image.cloneNode(false);
    if (image.currentSrc && image.currentSrc !== image.src) {
      cloned.src = image.currentSrc;
      cloned.srcset = "";
    }
    if (cloned.loading === "lazy") {
      cloned.loading = "eager";
    }
    return cloned;
  }
  async function cloneVideo(video, context) {
    if (video.ownerDocument && !video.currentSrc && video.poster) {
      return createImage(video.poster, video.ownerDocument);
    }
    const cloned = video.cloneNode(false);
    cloned.crossOrigin = "anonymous";
    if (video.currentSrc && video.currentSrc !== video.src) {
      cloned.src = video.currentSrc;
    }
    const ownerDocument = cloned.ownerDocument;
    if (ownerDocument) {
      let canPlay = true;
      await loadMedia(cloned, { onError: () => canPlay = false, onWarn: context.log.warn });
      if (!canPlay) {
        if (video.poster) {
          return createImage(video.poster, video.ownerDocument);
        }
        return cloned;
      }
      cloned.currentTime = video.currentTime;
      await new Promise((resolve) => {
        cloned.addEventListener("seeked", resolve, { once: true });
      });
      const canvas = ownerDocument.createElement("canvas");
      canvas.width = video.offsetWidth;
      canvas.height = video.offsetHeight;
      try {
        const ctx = canvas.getContext("2d");
        if (ctx)
          ctx.drawImage(cloned, 0, 0, canvas.width, canvas.height);
      } catch (error40) {
        context.log.warn("Failed to clone video", error40);
        if (video.poster) {
          return createImage(video.poster, video.ownerDocument);
        }
        return cloned;
      }
      return cloneCanvas(canvas, context);
    }
    return cloned;
  }
  function cloneElement(node, context) {
    if (isCanvasElement(node)) {
      return cloneCanvas(node, context);
    }
    if (isIFrameElement(node)) {
      return cloneIframe(node, context);
    }
    if (isImageElement(node)) {
      return cloneImage(node);
    }
    if (isVideoElement(node)) {
      return cloneVideo(node, context);
    }
    return node.cloneNode(false);
  }
  function getSandBox(context) {
    let sandbox = context.sandbox;
    if (!sandbox) {
      const { ownerDocument } = context;
      try {
        if (ownerDocument) {
          sandbox = ownerDocument.createElement("iframe");
          sandbox.id = `__SANDBOX__${uuid3()}`;
          sandbox.width = "0";
          sandbox.height = "0";
          sandbox.style.visibility = "hidden";
          sandbox.style.position = "fixed";
          ownerDocument.body.appendChild(sandbox);
          sandbox.srcdoc = '<!DOCTYPE html><meta charset="UTF-8"><title></title><body>';
          context.sandbox = sandbox;
        }
      } catch (error40) {
        context.log.warn("Failed to getSandBox", error40);
      }
    }
    return sandbox;
  }
  function getDefaultStyle(node, pseudoElement, context) {
    const { defaultComputedStyles } = context;
    const nodeName = node.nodeName.toLowerCase();
    const isSvgNode = isSVGElementNode(node) && nodeName !== "svg";
    const attributes = isSvgNode ? includedAttributes.map((name) => [name, node.getAttribute(name)]).filter(([, value]) => value !== null) : [];
    const key = [
      isSvgNode && "svg",
      nodeName,
      attributes.map((name, value) => `${name}=${value}`).join(","),
      pseudoElement
    ].filter(Boolean).join(":");
    if (defaultComputedStyles.has(key))
      return defaultComputedStyles.get(key);
    const sandbox = getSandBox(context);
    const sandboxWindow = sandbox?.contentWindow;
    if (!sandboxWindow)
      return /* @__PURE__ */ new Map();
    const sandboxDocument = sandboxWindow?.document;
    let root;
    let el;
    if (isSvgNode) {
      root = sandboxDocument.createElementNS(XMLNS, "svg");
      el = root.ownerDocument.createElementNS(root.namespaceURI, nodeName);
      attributes.forEach(([name, value]) => {
        el.setAttributeNS(null, name, value);
      });
      root.appendChild(el);
    } else {
      root = el = sandboxDocument.createElement(nodeName);
    }
    el.textContent = " ";
    sandboxDocument.body.appendChild(root);
    const computedStyle = sandboxWindow.getComputedStyle(el, pseudoElement);
    const styles3 = /* @__PURE__ */ new Map();
    for (let len = computedStyle.length, i = 0; i < len; i++) {
      const name = computedStyle.item(i);
      if (ignoredStyles.includes(name))
        continue;
      styles3.set(name, computedStyle.getPropertyValue(name));
    }
    sandboxDocument.body.removeChild(root);
    defaultComputedStyles.set(key, styles3);
    return styles3;
  }
  function getDiffStyle(style, defaultStyle, includeStyleProperties) {
    const diffStyle = /* @__PURE__ */ new Map();
    const prefixs = [];
    const prefixTree = /* @__PURE__ */ new Map();
    if (includeStyleProperties) {
      for (const name of includeStyleProperties) {
        applyTo(name);
      }
    } else {
      for (let len = style.length, i = 0; i < len; i++) {
        const name = style.item(i);
        applyTo(name);
      }
    }
    for (let len = prefixs.length, i = 0; i < len; i++) {
      prefixTree.get(prefixs[i])?.forEach((value, name) => diffStyle.set(name, value));
    }
    function applyTo(name) {
      const value = style.getPropertyValue(name);
      const priority = style.getPropertyPriority(name);
      const subIndex = name.lastIndexOf("-");
      const prefix = subIndex > -1 ? name.substring(0, subIndex) : void 0;
      if (prefix) {
        let map2 = prefixTree.get(prefix);
        if (!map2) {
          map2 = /* @__PURE__ */ new Map();
          prefixTree.set(prefix, map2);
        }
        map2.set(name, [value, priority]);
      }
      if (defaultStyle.get(name) === value && !priority)
        return;
      if (prefix) {
        prefixs.push(prefix);
      } else {
        diffStyle.set(name, [value, priority]);
      }
    }
    return diffStyle;
  }
  function copyCssStyles(node, cloned, isRoot, context) {
    const { ownerWindow, includeStyleProperties, currentParentNodeStyle } = context;
    const clonedStyle = cloned.style;
    const computedStyle = ownerWindow.getComputedStyle(node);
    const defaultStyle = getDefaultStyle(node, null, context);
    currentParentNodeStyle?.forEach((_, key) => {
      defaultStyle.delete(key);
    });
    const style = getDiffStyle(computedStyle, defaultStyle, includeStyleProperties);
    style.delete("transition-property");
    style.delete("all");
    style.delete("d");
    style.delete("content");
    if (isRoot) {
      style.delete("position");
      style.delete("margin-top");
      style.delete("margin-right");
      style.delete("margin-bottom");
      style.delete("margin-left");
      style.delete("margin-block-start");
      style.delete("margin-block-end");
      style.delete("margin-inline-start");
      style.delete("margin-inline-end");
      style.set("box-sizing", ["border-box", ""]);
    }
    if (style.get("background-clip")?.[0] === "text") {
      cloned.classList.add("______background-clip--text");
    }
    if (IN_CHROME) {
      if (!style.has("font-kerning"))
        style.set("font-kerning", ["normal", ""]);
      if ((style.get("overflow-x")?.[0] === "hidden" || style.get("overflow-y")?.[0] === "hidden") && style.get("text-overflow")?.[0] === "ellipsis" && node.scrollWidth === node.clientWidth) {
        style.set("text-overflow", ["clip", ""]);
      }
    }
    for (let len = clonedStyle.length, i = 0; i < len; i++) {
      clonedStyle.removeProperty(clonedStyle.item(i));
    }
    style.forEach(([value, priority], name) => {
      clonedStyle.setProperty(name, value, priority);
    });
    return style;
  }
  function copyInputValue(node, cloned) {
    if (isTextareaElement(node) || isInputElement(node) || isSelectElement(node)) {
      cloned.setAttribute("value", node.value);
    }
  }
  function copyPseudoClass(node, cloned, copyScrollbar, context, addWordToFontFamilies) {
    const { ownerWindow, svgStyleElement, svgStyles, currentNodeStyle } = context;
    if (!svgStyleElement || !ownerWindow)
      return;
    function copyBy(pseudoClass) {
      const computedStyle = ownerWindow.getComputedStyle(node, pseudoClass);
      let content = computedStyle.getPropertyValue("content");
      if (!content || content === "none")
        return;
      addWordToFontFamilies?.(content);
      content = content.replace(/(')|(")|(counter\(.+\))/g, "");
      const klasses = [uuid3()];
      const defaultStyle = getDefaultStyle(node, pseudoClass, context);
      currentNodeStyle?.forEach((_, key) => {
        defaultStyle.delete(key);
      });
      const style = getDiffStyle(computedStyle, defaultStyle, context.includeStyleProperties);
      style.delete("content");
      style.delete("-webkit-locale");
      if (style.get("background-clip")?.[0] === "text") {
        cloned.classList.add("______background-clip--text");
      }
      const cloneStyle = [
        `content: '${content}';`
      ];
      style.forEach(([value, priority], name) => {
        cloneStyle.push(`${name}: ${value}${priority ? " !important" : ""};`);
      });
      if (cloneStyle.length === 1)
        return;
      try {
        cloned.className = [cloned.className, ...klasses].join(" ");
      } catch (err) {
        context.log.warn("Failed to copyPseudoClass", err);
        return;
      }
      const cssText = cloneStyle.join("\n  ");
      let allClasses = svgStyles.get(cssText);
      if (!allClasses) {
        allClasses = [];
        svgStyles.set(cssText, allClasses);
      }
      allClasses.push(`.${klasses[0]}${pseudoClass}`);
    }
    pseudoClasses.forEach(copyBy);
    if (copyScrollbar)
      scrollbarPseudoClasses.forEach(copyBy);
  }
  async function appendChildNode(node, cloned, child, context, addWordToFontFamilies) {
    if (isElementNode(child) && (isStyleElement(child) || isScriptElement(child)))
      return;
    if (context.filter && !context.filter(child))
      return;
    if (excludeParentNodes.has(cloned.nodeName) || excludeParentNodes.has(child.nodeName)) {
      context.currentParentNodeStyle = void 0;
    } else {
      context.currentParentNodeStyle = context.currentNodeStyle;
    }
    const childCloned = await cloneNode(child, context, false, addWordToFontFamilies);
    if (context.isEnable("restoreScrollPosition")) {
      restoreScrollPosition(node, childCloned);
    }
    cloned.appendChild(childCloned);
  }
  async function cloneChildNodes(node, cloned, context, addWordToFontFamilies) {
    let firstChild = node.firstChild;
    if (isElementNode(node)) {
      if (node.shadowRoot) {
        firstChild = node.shadowRoot?.firstChild;
        context.shadowRoots.push(node.shadowRoot);
      }
    }
    for (let child = firstChild; child; child = child.nextSibling) {
      if (isCommentNode(child))
        continue;
      if (isElementNode(child) && isSlotElement(child) && typeof child.assignedNodes === "function") {
        const nodes = child.assignedNodes();
        for (let i = 0; i < nodes.length; i++) {
          await appendChildNode(node, cloned, nodes[i], context, addWordToFontFamilies);
        }
      } else {
        await appendChildNode(node, cloned, child, context, addWordToFontFamilies);
      }
    }
  }
  function restoreScrollPosition(node, chlidCloned) {
    if (!isHTMLElementNode(node) || !isHTMLElementNode(chlidCloned))
      return;
    const { scrollTop, scrollLeft } = node;
    if (!scrollTop && !scrollLeft) {
      return;
    }
    const { transform: transform2 } = chlidCloned.style;
    const matrix = new DOMMatrix(transform2);
    const { a, b, c, d } = matrix;
    matrix.a = 1;
    matrix.b = 0;
    matrix.c = 0;
    matrix.d = 1;
    matrix.translateSelf(-scrollLeft, -scrollTop);
    matrix.a = a;
    matrix.b = b;
    matrix.c = c;
    matrix.d = d;
    chlidCloned.style.transform = matrix.toString();
  }
  function applyCssStyleWithOptions(cloned, context) {
    const { backgroundColor, width, height, style: styles3 } = context;
    const clonedStyle = cloned.style;
    if (backgroundColor)
      clonedStyle.setProperty("background-color", backgroundColor, "important");
    if (width)
      clonedStyle.setProperty("width", `${width}px`, "important");
    if (height)
      clonedStyle.setProperty("height", `${height}px`, "important");
    if (styles3) {
      for (const name in styles3) clonedStyle[name] = styles3[name];
    }
  }
  async function cloneNode(node, context, isRoot = false, addWordToFontFamilies) {
    const { ownerDocument, ownerWindow, fontFamilies, onCloneEachNode } = context;
    if (ownerDocument && isTextNode(node)) {
      if (addWordToFontFamilies && /\S/.test(node.data)) {
        addWordToFontFamilies(node.data);
      }
      return ownerDocument.createTextNode(node.data);
    }
    if (ownerDocument && ownerWindow && isElementNode(node) && (isHTMLElementNode(node) || isSVGElementNode(node))) {
      const cloned2 = await cloneElement(node, context);
      if (context.isEnable("removeAbnormalAttributes")) {
        const names = cloned2.getAttributeNames();
        for (let len = names.length, i = 0; i < len; i++) {
          const name = names[i];
          if (!NORMAL_ATTRIBUTE_RE.test(name)) {
            cloned2.removeAttribute(name);
          }
        }
      }
      const style = context.currentNodeStyle = copyCssStyles(node, cloned2, isRoot, context);
      if (isRoot)
        applyCssStyleWithOptions(cloned2, context);
      let copyScrollbar = false;
      if (context.isEnable("copyScrollbar")) {
        const overflow = [
          style.get("overflow-x")?.[0],
          style.get("overflow-y")?.[0]
        ];
        copyScrollbar = overflow.includes("scroll") || (overflow.includes("auto") || overflow.includes("overlay")) && (node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth);
      }
      const textTransform = style.get("text-transform")?.[0];
      const families = splitFontFamily(style.get("font-family")?.[0]);
      const addWordToFontFamilies2 = families ? (word) => {
        if (textTransform === "uppercase") {
          word = word.toUpperCase();
        } else if (textTransform === "lowercase") {
          word = word.toLowerCase();
        } else if (textTransform === "capitalize") {
          word = word[0].toUpperCase() + word.substring(1);
        }
        families.forEach((family) => {
          let fontFamily = fontFamilies.get(family);
          if (!fontFamily) {
            fontFamilies.set(family, fontFamily = /* @__PURE__ */ new Set());
          }
          word.split("").forEach((text) => fontFamily.add(text));
        });
      } : void 0;
      copyPseudoClass(
        node,
        cloned2,
        copyScrollbar,
        context,
        addWordToFontFamilies2
      );
      copyInputValue(node, cloned2);
      if (!isVideoElement(node)) {
        await cloneChildNodes(
          node,
          cloned2,
          context,
          addWordToFontFamilies2
        );
      }
      await onCloneEachNode?.(cloned2);
      return cloned2;
    }
    const cloned = node.cloneNode(false);
    await cloneChildNodes(node, cloned, context);
    await onCloneEachNode?.(cloned);
    return cloned;
  }
  function destroyContext(context) {
    context.ownerDocument = void 0;
    context.ownerWindow = void 0;
    context.svgStyleElement = void 0;
    context.svgDefsElement = void 0;
    context.svgStyles.clear();
    context.defaultComputedStyles.clear();
    if (context.sandbox) {
      try {
        context.sandbox.remove();
      } catch (err) {
        context.log.warn("Failed to destroyContext", err);
      }
      context.sandbox = void 0;
    }
    context.workers = [];
    context.fontFamilies.clear();
    context.fontCssTexts.clear();
    context.requests.clear();
    context.tasks = [];
    context.shadowRoots = [];
  }
  function baseFetch(options) {
    const { url: url2, timeout, responseType, ...requestInit } = options;
    const controller = new AbortController();
    const timer = timeout ? setTimeout(() => controller.abort(), timeout) : void 0;
    return fetch(url2, { signal: controller.signal, ...requestInit }).then((response) => {
      if (!response.ok) {
        throw new Error("Failed fetch, not 2xx response", { cause: response });
      }
      switch (responseType) {
        case "arrayBuffer":
          return response.arrayBuffer();
        case "dataUrl":
          return response.blob().then(blobToDataUrl);
        case "text":
        default:
          return response.text();
      }
    }).finally(() => clearTimeout(timer));
  }
  function contextFetch(context, options) {
    const { url: rawUrl, requestType = "text", responseType = "text", imageDom } = options;
    let url2 = rawUrl;
    const {
      timeout,
      acceptOfImage,
      requests,
      fetchFn,
      fetch: {
        requestInit,
        bypassingCache,
        placeholderImage
      },
      font,
      workers,
      fontFamilies
    } = context;
    if (requestType === "image" && (IN_SAFARI || IN_FIREFOX)) {
      context.drawImageCount++;
    }
    let request = requests.get(rawUrl);
    if (!request) {
      if (bypassingCache) {
        if (bypassingCache instanceof RegExp && bypassingCache.test(url2)) {
          url2 += (/\?/.test(url2) ? "&" : "?") + (/* @__PURE__ */ new Date()).getTime();
        }
      }
      const canFontMinify = requestType.startsWith("font") && font && font.minify;
      const fontTexts = /* @__PURE__ */ new Set();
      if (canFontMinify) {
        const families = requestType.split(";")[1].split(",");
        families.forEach((family) => {
          if (!fontFamilies.has(family))
            return;
          fontFamilies.get(family).forEach((text) => fontTexts.add(text));
        });
      }
      const needFontMinify = canFontMinify && fontTexts.size;
      const baseFetchOptions = {
        url: url2,
        timeout,
        responseType: needFontMinify ? "arrayBuffer" : responseType,
        headers: requestType === "image" ? { accept: acceptOfImage } : void 0,
        ...requestInit
      };
      request = {
        type: requestType,
        resolve: void 0,
        reject: void 0,
        response: null
      };
      request.response = (async () => {
        if (fetchFn && requestType === "image") {
          const result2 = await fetchFn(rawUrl);
          if (result2)
            return result2;
        }
        if (!IN_SAFARI && rawUrl.startsWith("http") && workers.length) {
          return new Promise((resolve, reject) => {
            const worker = workers[requests.size & workers.length - 1];
            worker.postMessage({ rawUrl, ...baseFetchOptions });
            request.resolve = resolve;
            request.reject = reject;
          });
        }
        return baseFetch(baseFetchOptions);
      })().catch((error40) => {
        requests.delete(rawUrl);
        if (requestType === "image" && placeholderImage) {
          context.log.warn("Failed to fetch image base64, trying to use placeholder image", url2);
          return typeof placeholderImage === "string" ? placeholderImage : placeholderImage(imageDom);
        }
        throw error40;
      });
      requests.set(rawUrl, request);
    }
    return request.response;
  }
  async function replaceCssUrlToDataUrl(cssText, baseUrl, context, isImage) {
    if (!hasCssUrl(cssText))
      return cssText;
    for (const [rawUrl, url2] of parseCssUrls(cssText, baseUrl)) {
      try {
        const dataUrl = await contextFetch(
          context,
          {
            url: url2,
            requestType: isImage ? "image" : "text",
            responseType: "dataUrl"
          }
        );
        cssText = cssText.replace(toRE(rawUrl), `$1${dataUrl}$3`);
      } catch (error40) {
        context.log.warn("Failed to fetch css data url", rawUrl, error40);
      }
    }
    return cssText;
  }
  function hasCssUrl(cssText) {
    return /url\((['"]?)([^'"]+?)\1\)/.test(cssText);
  }
  function parseCssUrls(cssText, baseUrl) {
    const result2 = [];
    cssText.replace(URL_RE, (raw, quotation, url2) => {
      result2.push([url2, resolveUrl(url2, baseUrl)]);
      return raw;
    });
    return result2.filter(([url2]) => !isDataUrl(url2));
  }
  function toRE(url2) {
    const escaped = url2.replace(/([.*+?^${}()|\[\]\/\\])/g, "\\$1");
    return new RegExp(`(url\\(['"]?)(${escaped})(['"]?\\))`, "g");
  }
  function embedCssStyleImage(style, context) {
    return properties.map((property) => {
      const value = style.getPropertyValue(property);
      if (!value || value === "none") {
        return null;
      }
      if (IN_SAFARI || IN_FIREFOX) {
        context.drawImageCount++;
      }
      return replaceCssUrlToDataUrl(value, null, context, true).then((newValue) => {
        if (!newValue || value === newValue)
          return;
        style.setProperty(
          property,
          newValue,
          style.getPropertyPriority(property)
        );
      });
    }).filter(Boolean);
  }
  function embedImageElement(cloned, context) {
    if (isImageElement(cloned)) {
      const originalSrc = cloned.currentSrc || cloned.src;
      if (!isDataUrl(originalSrc)) {
        return [
          contextFetch(context, {
            url: originalSrc,
            imageDom: cloned,
            requestType: "image",
            responseType: "dataUrl"
          }).then((url2) => {
            if (!url2)
              return;
            cloned.srcset = "";
            cloned.dataset.originalSrc = originalSrc;
            cloned.src = url2 || "";
          })
        ];
      }
      if (IN_SAFARI || IN_FIREFOX) {
        context.drawImageCount++;
      }
    } else if (isSVGElementNode(cloned) && !isDataUrl(cloned.href.baseVal)) {
      const originalSrc = cloned.href.baseVal;
      return [
        contextFetch(context, {
          url: originalSrc,
          imageDom: cloned,
          requestType: "image",
          responseType: "dataUrl"
        }).then((url2) => {
          if (!url2)
            return;
          cloned.dataset.originalSrc = originalSrc;
          cloned.href.baseVal = url2 || "";
        })
      ];
    }
    return [];
  }
  function embedSvgUse(cloned, context) {
    const { ownerDocument, svgDefsElement } = context;
    const href = cloned.getAttribute("href") ?? cloned.getAttribute("xlink:href");
    if (!href)
      return [];
    const [svgUrl, id] = href.split("#");
    if (id) {
      const query = `#${id}`;
      const definition = context.shadowRoots.reduce(
        (res, root) => {
          return res ?? root.querySelector(`svg ${query}`);
        },
        ownerDocument?.querySelector(`svg ${query}`)
      );
      if (svgUrl) {
        cloned.setAttribute("href", query);
      }
      if (svgDefsElement?.querySelector(query))
        return [];
      if (definition) {
        svgDefsElement?.appendChild(definition.cloneNode(true));
        return [];
      } else if (svgUrl) {
        return [
          contextFetch(context, {
            url: svgUrl,
            responseType: "text"
          }).then((svgData) => {
            svgDefsElement?.insertAdjacentHTML("beforeend", svgData);
          })
        ];
      }
    }
    return [];
  }
  function embedNode(cloned, context) {
    const { tasks } = context;
    if (isElementNode(cloned)) {
      if (isImageElement(cloned) || isSVGImageElementNode(cloned)) {
        tasks.push(...embedImageElement(cloned, context));
      }
      if (isSVGUseElementNode(cloned)) {
        tasks.push(...embedSvgUse(cloned, context));
      }
    }
    if (isHTMLElementNode(cloned)) {
      tasks.push(...embedCssStyleImage(cloned.style, context));
    }
    cloned.childNodes.forEach((child) => {
      embedNode(child, context);
    });
  }
  async function embedWebFont(clone2, context) {
    const {
      ownerDocument,
      svgStyleElement,
      fontFamilies,
      fontCssTexts,
      tasks,
      font
    } = context;
    if (!ownerDocument || !svgStyleElement || !fontFamilies.size) {
      return;
    }
    if (font && font.cssText) {
      const cssText = filterPreferredFormat(font.cssText, context);
      svgStyleElement.appendChild(ownerDocument.createTextNode(`${cssText}
`));
    } else {
      const styleSheets = Array.from(ownerDocument.styleSheets).filter((styleSheet) => {
        try {
          return "cssRules" in styleSheet && Boolean(styleSheet.cssRules.length);
        } catch (error40) {
          context.log.warn(`Error while reading CSS rules from ${styleSheet.href}`, error40);
          return false;
        }
      });
      const tempDoc = ownerDocument.implementation.createHTMLDocument("");
      const tempStyleEl = tempDoc.createElement("style");
      tempDoc.head.appendChild(tempStyleEl);
      const tempStyleSheet = tempStyleEl.sheet;
      await Promise.all(
        styleSheets.flatMap((styleSheet) => {
          return Array.from(styleSheet.cssRules).map(async (cssRule) => {
            if (isCSSImportRule(cssRule)) {
              const baseUrl = cssRule.href;
              let cssText = "";
              try {
                cssText = await contextFetch(context, {
                  url: baseUrl,
                  requestType: "text",
                  responseType: "text"
                });
              } catch (error40) {
                context.log.warn(`Error fetch remote css import from ${baseUrl}`, error40);
              }
              const replacedCssText = cssText.replace(
                URL_RE,
                (raw, quotation, url2) => raw.replace(url2, resolveUrl(url2, baseUrl))
              );
              for (const rule of parseCss(replacedCssText)) {
                try {
                  tempStyleSheet.insertRule(rule, tempStyleSheet.cssRules.length);
                } catch (error40) {
                  context.log.warn("Error inserting rule from remote css import", { rule, error: error40 });
                }
              }
            }
          });
        })
      );
      if (tempStyleSheet.cssRules.length)
        styleSheets.push(tempStyleSheet);
      const cssRules = [];
      styleSheets.forEach((sheet) => {
        unwrapCssLayers(sheet.cssRules, cssRules);
      });
      cssRules.filter((cssRule) => isCssFontFaceRule(cssRule) && hasCssUrl(cssRule.style.getPropertyValue("src")) && splitFontFamily(cssRule.style.getPropertyValue("font-family"))?.some((val) => fontFamilies.has(val))).forEach((value) => {
        const rule = value;
        const cssText = fontCssTexts.get(rule.cssText);
        if (cssText) {
          svgStyleElement.appendChild(ownerDocument.createTextNode(`${cssText}
`));
        } else {
          tasks.push(
            replaceCssUrlToDataUrl(
              rule.cssText,
              rule.parentStyleSheet ? rule.parentStyleSheet.href : null,
              context
            ).then((cssText2) => {
              cssText2 = filterPreferredFormat(cssText2, context);
              fontCssTexts.set(rule.cssText, cssText2);
              svgStyleElement.appendChild(ownerDocument.createTextNode(`${cssText2}
`));
            })
          );
        }
      });
    }
  }
  function parseCss(source) {
    if (source == null)
      return [];
    const result2 = [];
    let cssText = source.replace(COMMENTS_RE, "");
    while (true) {
      const matches = KEYFRAMES_RE.exec(cssText);
      if (!matches)
        break;
      result2.push(matches[0]);
    }
    cssText = cssText.replace(KEYFRAMES_RE, "");
    const IMPORT_RE = /@import[\s\S]*?url\([^)]*\)[\s\S]*?;/gi;
    const UNIFIED_RE = new RegExp(
      // eslint-disable-next-line
      "((\\s*?(?:\\/\\*[\\s\\S]*?\\*\\/)?\\s*?@media[\\s\\S]*?){([\\s\\S]*?)}\\s*?})|(([\\s\\S]*?){([\\s\\S]*?)})",
      "gi"
    );
    while (true) {
      let matches = IMPORT_RE.exec(cssText);
      if (!matches) {
        matches = UNIFIED_RE.exec(cssText);
        if (!matches) {
          break;
        } else {
          IMPORT_RE.lastIndex = UNIFIED_RE.lastIndex;
        }
      } else {
        UNIFIED_RE.lastIndex = IMPORT_RE.lastIndex;
      }
      result2.push(matches[0]);
    }
    return result2;
  }
  function filterPreferredFormat(str, context) {
    const { font } = context;
    const preferredFormat = font ? font?.preferredFormat : void 0;
    return preferredFormat ? str.replace(FONT_SRC_RE, (match) => {
      while (true) {
        const [src, , format] = URL_WITH_FORMAT_RE.exec(match) || [];
        if (!format)
          return "";
        if (format === preferredFormat)
          return `src: ${src};`;
      }
    }) : str;
  }
  function unwrapCssLayers(rules, out = []) {
    for (const rule of Array.from(rules)) {
      if (isLayerBlockRule(rule)) {
        out.push(...unwrapCssLayers(rule.cssRules));
      } else if ("cssRules" in rule) {
        unwrapCssLayers(rule.cssRules, out);
      } else {
        out.push(rule);
      }
    }
    return out;
  }
  function svgHasExternalResources(svg) {
    return SVG_EXTERNAL_RESOURCE_REGEX.test(svg.innerHTML);
  }
  async function domToForeignObjectSvg(node, options) {
    const context = await orCreateContext(node, options);
    if (isElementNode(context.node) && isSVGElementNode(context.node) && !svgHasExternalResources(context.node))
      return context.node;
    const {
      ownerDocument,
      log: log2,
      tasks,
      svgStyleElement,
      svgDefsElement,
      svgStyles,
      font,
      progress,
      autoDestruct,
      onCloneNode,
      onEmbedNode,
      onCreateForeignObjectSvg
    } = context;
    log2.time("clone node");
    const clone2 = await cloneNode(context.node, context, true);
    if (svgStyleElement && ownerDocument) {
      let allCssText = "";
      svgStyles.forEach((klasses, cssText) => {
        allCssText += `${klasses.join(",\n")} {
  ${cssText}
}
`;
      });
      svgStyleElement.appendChild(ownerDocument.createTextNode(allCssText));
    }
    log2.timeEnd("clone node");
    await onCloneNode?.(clone2);
    if (font !== false && isElementNode(clone2)) {
      log2.time("embed web font");
      await embedWebFont(clone2, context);
      log2.timeEnd("embed web font");
    }
    log2.time("embed node");
    embedNode(clone2, context);
    const count = tasks.length;
    let current = 0;
    const runTask = async () => {
      while (true) {
        const task = tasks.pop();
        if (!task)
          break;
        try {
          await task;
        } catch (error40) {
          context.log.warn("Failed to run task", error40);
        }
        progress?.(++current, count);
      }
    };
    progress?.(current, count);
    await Promise.all([...Array.from({ length: 4 })].map(runTask));
    log2.timeEnd("embed node");
    await onEmbedNode?.(clone2);
    const svg = createForeignObjectSvg(clone2, context);
    svgDefsElement && svg.insertBefore(svgDefsElement, svg.children[0]);
    svgStyleElement && svg.insertBefore(svgStyleElement, svg.children[0]);
    autoDestruct && destroyContext(context);
    await onCreateForeignObjectSvg?.(svg);
    return svg;
  }
  function createForeignObjectSvg(clone2, context) {
    const { width, height } = context;
    const svg = createSvg(width, height, clone2.ownerDocument);
    const foreignObject = svg.ownerDocument.createElementNS(svg.namespaceURI, "foreignObject");
    foreignObject.setAttributeNS(null, "x", "0%");
    foreignObject.setAttributeNS(null, "y", "0%");
    foreignObject.setAttributeNS(null, "width", "100%");
    foreignObject.setAttributeNS(null, "height", "100%");
    foreignObject.append(clone2);
    svg.appendChild(foreignObject);
    return svg;
  }
  async function domToCanvas(node, options) {
    const context = await orCreateContext(node, options);
    const svg = await domToForeignObjectSvg(context);
    const dataUrl = svgToDataUrl(svg, context.isEnable("removeControlCharacter"));
    if (!context.autoDestruct) {
      context.svgStyleElement = createStyleElement(context.ownerDocument);
      context.svgDefsElement = context.ownerDocument?.createElementNS(XMLNS, "defs");
      context.svgStyles.clear();
    }
    const image = createImage(dataUrl, svg.ownerDocument);
    return await imageToCanvas(image, context);
  }
  async function domToBlob(node, options) {
    const context = await orCreateContext(node, options);
    const { log: log2, type, quality, dpi } = context;
    const canvas = await domToCanvas(context);
    log2.time("canvas to blob");
    const blob = await canvasToBlob(canvas, type, quality);
    if (["image/png", "image/jpeg"].includes(type) && dpi) {
      const arrayBuffer = await blobToArrayBuffer(blob.slice(0, 33));
      let uint8Array = new Uint8Array(arrayBuffer);
      if (type === "image/png") {
        uint8Array = changePngDpi(uint8Array, dpi);
      } else if (type === "image/jpeg") {
        uint8Array = changeJpegDpi(uint8Array, dpi);
      }
      log2.timeEnd("canvas to blob");
      return new Blob([uint8Array, blob.slice(33)], { type });
    }
    log2.timeEnd("canvas to blob");
    return blob;
  }
  async function domToDataUrl(node, options) {
    const context = await orCreateContext(node, options);
    const { log: log2, quality, type, dpi } = context;
    const canvas = await domToCanvas(context);
    log2.time("canvas to data url");
    let dataUrl = canvas.toDataURL(type, quality);
    if (["image/png", "image/jpeg"].includes(type) && dpi && SUPPORT_ATOB && SUPPORT_BTOA) {
      const [format, body] = dataUrl.split(",");
      let headerLength = 0;
      let overwritepHYs = false;
      if (type === "image/png") {
        const b64Index = detectPhysChunkFromDataUrl(body);
        if (b64Index >= 0) {
          headerLength = Math.ceil((b64Index + 28) / 3) * 4;
          overwritepHYs = true;
        } else {
          headerLength = 33 / 3 * 4;
        }
      } else if (type === "image/jpeg") {
        headerLength = 18 / 3 * 4;
      }
      const stringHeader = body.substring(0, headerLength);
      const restOfData = body.substring(headerLength);
      const headerBytes = window.atob(stringHeader);
      const uint8Array = new Uint8Array(headerBytes.length);
      for (let i = 0; i < uint8Array.length; i++) {
        uint8Array[i] = headerBytes.charCodeAt(i);
      }
      const finalArray = type === "image/png" ? changePngDpi(uint8Array, dpi, overwritepHYs) : changeJpegDpi(uint8Array, dpi);
      const base64Header = window.btoa(String.fromCharCode(...finalArray));
      dataUrl = [format, ",", base64Header, restOfData].join("");
    }
    log2.timeEnd("canvas to data url");
    return dataUrl;
  }
  async function domToSvg(node, options) {
    const context = await orCreateContext(node, options);
    const { width, height, ownerDocument } = context;
    const dataUrl = await domToDataUrl(context);
    const svg = createSvg(width, height, ownerDocument);
    const svgImage = svg.ownerDocument.createElementNS(svg.namespaceURI, "image");
    svgImage.setAttributeNS(null, "href", dataUrl);
    svgImage.setAttributeNS(null, "height", "100%");
    svgImage.setAttributeNS(null, "width", "100%");
    svg.appendChild(svgImage);
    return svgToDataUrl(svg, context.isEnable("removeControlCharacter"));
  }
  async function domToImage(node, options) {
    const context = await orCreateContext(node, options);
    const { ownerDocument, width, height, scale, type } = context;
    const url2 = type === "image/svg+xml" ? await domToSvg(context) : await domToDataUrl(context);
    const image = createImage(url2, ownerDocument);
    image.width = Math.floor(width * scale);
    image.height = Math.floor(height * scale);
    image.style.width = `${width}px`;
    image.style.height = `${height}px`;
    return image;
  }
  async function domToJpeg(node, options) {
    return domToDataUrl(
      await orCreateContext(node, { ...options, type: "image/jpeg" })
    );
  }
  async function domToPixel(node, options) {
    const context = await orCreateContext(node, options);
    const canvas = await domToCanvas(context);
    return canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
  }
  async function domToPng(node, options) {
    return domToDataUrl(
      await orCreateContext(node, { ...options, type: "image/png" })
    );
  }
  async function domToWebp(node, options) {
    return domToDataUrl(
      await orCreateContext(node, { ...options, type: "image/webp" })
    );
  }
  var _P, _H, _Y, _S, pngDataTable, b64PhysSignature1, b64PhysSignature2, b64PhysSignature3, PREFIX, IN_BROWSER, SUPPORT_WEB_WORKER, SUPPORT_ATOB, SUPPORT_BTOA, USER_AGENT, IN_CHROME, IN_SAFARI, IN_FIREFOX, isContext, isCssFontFaceRule, isCSSImportRule, isLayerBlockRule, isElementNode, isSVGElementNode, isSVGImageElementNode, isSVGUseElementNode, isHTMLElementNode, isCommentNode, isTextNode, isImageElement, isVideoElement, isCanvasElement, isTextareaElement, isInputElement, isStyleElement, isScriptElement, isSelectElement, isSlotElement, isIFrameElement, consoleWarn, isDataUrl, XMLNS, blobToDataUrl, blobToArrayBuffer, uuid3, uid2, ignoredStyles, includedAttributes, pseudoClasses, scrollbarPseudoClasses, excludeParentNodes, NORMAL_ATTRIBUTE_RE, URL_RE, properties, COMMENTS_RE, KEYFRAMES_RE, URL_WITH_FORMAT_RE, FONT_SRC_RE, SVG_EXTERNAL_RESOURCE_REGEX;
  var init_dist = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/modern-screenshot/dist/index.mjs"() {
      _P = "p".charCodeAt(0);
      _H = "H".charCodeAt(0);
      _Y = "Y".charCodeAt(0);
      _S = "s".charCodeAt(0);
      b64PhysSignature1 = "AAlwSFlz";
      b64PhysSignature2 = "AAAJcEhZ";
      b64PhysSignature3 = "AAAACXBI";
      PREFIX = "[modern-screenshot]";
      IN_BROWSER = typeof window !== "undefined";
      SUPPORT_WEB_WORKER = IN_BROWSER && "Worker" in window;
      SUPPORT_ATOB = IN_BROWSER && "atob" in window;
      SUPPORT_BTOA = IN_BROWSER && "btoa" in window;
      USER_AGENT = IN_BROWSER ? window.navigator?.userAgent : "";
      IN_CHROME = USER_AGENT.includes("Chrome");
      IN_SAFARI = USER_AGENT.includes("AppleWebKit") && !IN_CHROME;
      IN_FIREFOX = USER_AGENT.includes("Firefox");
      isContext = (value) => value && "__CONTEXT__" in value;
      isCssFontFaceRule = (rule) => rule.constructor.name === "CSSFontFaceRule";
      isCSSImportRule = (rule) => rule.constructor.name === "CSSImportRule";
      isLayerBlockRule = (rule) => rule.constructor.name === "CSSLayerBlockRule";
      isElementNode = (node) => node.nodeType === 1;
      isSVGElementNode = (node) => typeof node.className === "object";
      isSVGImageElementNode = (node) => node.tagName === "image";
      isSVGUseElementNode = (node) => node.tagName === "use";
      isHTMLElementNode = (node) => isElementNode(node) && typeof node.style !== "undefined" && !isSVGElementNode(node);
      isCommentNode = (node) => node.nodeType === 8;
      isTextNode = (node) => node.nodeType === 3;
      isImageElement = (node) => node.tagName === "IMG";
      isVideoElement = (node) => node.tagName === "VIDEO";
      isCanvasElement = (node) => node.tagName === "CANVAS";
      isTextareaElement = (node) => node.tagName === "TEXTAREA";
      isInputElement = (node) => node.tagName === "INPUT";
      isStyleElement = (node) => node.tagName === "STYLE";
      isScriptElement = (node) => node.tagName === "SCRIPT";
      isSelectElement = (node) => node.tagName === "SELECT";
      isSlotElement = (node) => node.tagName === "SLOT";
      isIFrameElement = (node) => node.tagName === "IFRAME";
      consoleWarn = (...args) => console.warn(PREFIX, ...args);
      isDataUrl = (url2) => url2.startsWith("data:");
      XMLNS = "http://www.w3.org/2000/svg";
      blobToDataUrl = (blob) => readBlob(blob, "dataUrl");
      blobToArrayBuffer = (blob) => readBlob(blob, "arrayBuffer");
      uuid3 = /* @__PURE__ */ (function uuid22() {
        let counter = 0;
        const random = () => `0000${(Math.random() * 36 ** 4 << 0).toString(36)}`.slice(-4);
        return () => {
          counter += 1;
          return `u${random()}${counter}`;
        };
      })();
      uid2 = 0;
      ignoredStyles = [
        "width",
        "height",
        "-webkit-text-fill-color"
      ];
      includedAttributes = [
        "stroke",
        "fill"
      ];
      pseudoClasses = [
        "::before",
        "::after"
        // '::placeholder', TODO
      ];
      scrollbarPseudoClasses = [
        "::-webkit-scrollbar",
        "::-webkit-scrollbar-button",
        // '::-webkit-scrollbar:horizontal', TODO
        "::-webkit-scrollbar-thumb",
        "::-webkit-scrollbar-track",
        "::-webkit-scrollbar-track-piece",
        // '::-webkit-scrollbar:vertical', TODO
        "::-webkit-scrollbar-corner",
        "::-webkit-resizer"
      ];
      excludeParentNodes = /* @__PURE__ */ new Set([
        "symbol"
        // test/fixtures/svg.symbol.html
      ]);
      NORMAL_ATTRIBUTE_RE = /^[\w-:]+$/;
      URL_RE = /url\((['"]?)([^'"]+?)\1\)/g;
      properties = [
        "background-image",
        "border-image-source",
        "-webkit-border-image",
        "-webkit-mask-image",
        "list-style-image"
      ];
      COMMENTS_RE = /(\/\*[\s\S]*?\*\/)/g;
      KEYFRAMES_RE = /((@.*?keyframes [\s\S]*?){([\s\S]*?}\s*?)})/gi;
      URL_WITH_FORMAT_RE = /url\([^)]+\)\s*format\((["']?)([^"']+)\1\)/g;
      FONT_SRC_RE = /src:\s*(?:url\([^)]+\)\s*format\([^)]+\)[,;]\s*)+/g;
      SVG_EXTERNAL_RESOURCE_REGEX = /\bx?link:?href\s*=\s*["'](?!data:)[^"']+["']/i;
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/ai-motion/build/Motion.js
  function computeBorderGeometry(pixelWidth, pixelHeight, borderWidth, glowWidth) {
    const shortSide = Math.max(1, Math.min(pixelWidth, pixelHeight));
    const borderWidthPx = Math.min(borderWidth, 20);
    const glowWidthPx = glowWidth;
    const totalThick = Math.min(borderWidthPx + glowWidthPx, shortSide);
    const insetX = Math.min(totalThick, Math.floor(pixelWidth / 2));
    const insetY = Math.min(totalThick, Math.floor(pixelHeight / 2));
    const toClipX = (x) => x / pixelWidth * 2 - 1;
    const toClipY = (y) => y / pixelHeight * 2 - 1;
    const x0 = 0;
    const x1 = pixelWidth;
    const y0 = 0;
    const y1 = pixelHeight;
    const xi0 = insetX;
    const xi1 = pixelWidth - insetX;
    const yi0 = insetY;
    const yi1 = pixelHeight - insetY;
    const X0 = toClipX(x0);
    const X1 = toClipX(x1);
    const Y0 = toClipY(y0);
    const Y1 = toClipY(y1);
    const Xi0 = toClipX(xi0);
    const Xi1 = toClipX(xi1);
    const Yi0 = toClipY(yi0);
    const Yi1 = toClipY(yi1);
    const u0 = 0;
    const v0 = 0;
    const u1 = 1;
    const v1 = 1;
    const ui0 = insetX / pixelWidth;
    const ui1 = 1 - insetX / pixelWidth;
    const vi0 = insetY / pixelHeight;
    const vi1 = 1 - insetY / pixelHeight;
    const positions = new Float32Array([
      // Top strip
      X0,
      Y0,
      X1,
      Y0,
      X0,
      Yi0,
      X0,
      Yi0,
      X1,
      Y0,
      X1,
      Yi0,
      // Bottom strip
      X0,
      Yi1,
      X1,
      Yi1,
      X0,
      Y1,
      X0,
      Y1,
      X1,
      Yi1,
      X1,
      Y1,
      // Left strip
      X0,
      Yi0,
      Xi0,
      Yi0,
      X0,
      Yi1,
      X0,
      Yi1,
      Xi0,
      Yi0,
      Xi0,
      Yi1,
      // Right strip
      Xi1,
      Yi0,
      X1,
      Yi0,
      Xi1,
      Yi1,
      Xi1,
      Yi1,
      X1,
      Yi0,
      X1,
      Yi1
    ]);
    const uvs = new Float32Array([
      // Top strip
      u0,
      v0,
      u1,
      v0,
      u0,
      vi0,
      u0,
      vi0,
      u1,
      v0,
      u1,
      vi0,
      // Bottom strip
      u0,
      vi1,
      u1,
      vi1,
      u0,
      v1,
      u0,
      v1,
      u1,
      vi1,
      u1,
      v1,
      // Left strip
      u0,
      vi0,
      ui0,
      vi0,
      u0,
      vi1,
      u0,
      vi1,
      ui0,
      vi0,
      ui0,
      vi1,
      // Right strip
      ui1,
      vi0,
      u1,
      vi0,
      ui1,
      vi1,
      ui1,
      vi1,
      u1,
      vi0,
      u1,
      vi1
    ]);
    return { positions, uvs };
  }
  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("Failed to create shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader) || "Unknown shader error";
      gl.deleteShader(shader);
      throw new Error(info);
    }
    return shader;
  }
  function createProgram(gl, vertexSource, fragmentSource) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();
    if (!program) throw new Error("Failed to create program");
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program) || "Unknown link error";
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      throw new Error(info);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return program;
  }
  function parseColor(colorStr) {
    const match = colorStr.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (!match) {
      throw new Error(`Invalid color format: ${colorStr}`);
    }
    const [, r, g, b] = match;
    return [parseInt(r) / 255, parseInt(g) / 255, parseInt(b) / 255];
  }
  var fragmentShaderSource, vertexShaderSource, DEFAULT_COLORS, Motion;
  var init_Motion = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/ai-motion/build/Motion.js"() {
      fragmentShaderSource = `#version 300 es
precision lowp float;
in vec2 vUV;
out vec4 outColor;
uniform vec2 uResolution;
uniform float uTime;
uniform float uBorderWidth;
uniform float uGlowWidth;
uniform float uBorderRadius;
uniform vec3 uColors[4];
uniform float uGlowExponent;
uniform float uGlowFactor;
const float PI = 3.14159265359;
const float TWO_PI = 2.0 * PI;
const float HALF_PI = 0.5 * PI;
const vec4 startPositions = vec4(0.0, PI, HALF_PI, 1.5 * PI);
const vec4 speeds = vec4(-1.9, -1.9, -1.5, 2.1);
const vec4 innerRadius = vec4(PI * 0.8, PI * 0.7, PI * 0.3, PI * 0.1);
const vec4 outerRadius = vec4(PI * 1.2, PI * 0.9, PI * 0.6, PI * 0.4);
float random(vec2 st) {
return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}
vec2 random2(vec2 st) {
return vec2(random(st), random(st + 1.0));
}
float aaStep(float edge, float d) {
float width = fwidth(d);
return smoothstep(edge - width * 0.5, edge + width * 0.5, d);
}
float aaFract(float x) {
float f = fract(x);
float w = fwidth(x);
float smooth_f = f * (1.0 - smoothstep(1.0 - w, 1.0, f));
return smooth_f;
}
float sdRoundedBox(in vec2 p, in vec2 b, in float r) {
vec2 q = abs(p) - b + r;
return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
float getInnerGlow(vec2 p, vec2 b, float radius) {
float dist_x = b.x - abs(p.x);
float dist_y = b.y - abs(p.y);
float glow_x = smoothstep(radius, 0.0, dist_x);
float glow_y = smoothstep(radius, 0.0, dist_y);
return 1.0 - (1.0 - glow_x) * (1.0 - glow_y);
}
float getVignette(vec2 uv) {
vec2 vignetteUv = uv;
vignetteUv = vignetteUv * (1.0 - vignetteUv);
float vignette = vignetteUv.x * vignetteUv.y * 25.0;
vignette = pow(vignette, 0.16);
vignette = 1.0 - vignette;
return vignette;
}
float uvToAngle(vec2 uv) {
vec2 center = vec2(0.5);
vec2 dir = uv - center;
return atan(dir.y, dir.x) + PI;
}
void main() {
vec2 uv = vUV;
vec2 pos = uv * uResolution;
vec2 centeredPos = pos - uResolution * 0.5;
vec2 size = uResolution - uBorderWidth;
vec2 halfSize = size * 0.5;
float dBorderBox = sdRoundedBox(centeredPos, halfSize, uBorderRadius);
float border = aaStep(0.0, dBorderBox);
float glow = getInnerGlow(centeredPos, halfSize, uGlowWidth);
float vignette = getVignette(uv);
glow *= vignette;
float posAngle = uvToAngle(uv);
vec4 lightCenter = mod(startPositions + speeds * uTime, TWO_PI);
vec4 angleDist = abs(posAngle - lightCenter);
vec4 disToLight = min(angleDist, TWO_PI - angleDist) / TWO_PI;
float intensityBorder[4];
intensityBorder[0] = 1.0;
intensityBorder[1] = smoothstep(0.4, 0.0, disToLight.y);
intensityBorder[2] = smoothstep(0.4, 0.0, disToLight.z);
intensityBorder[3] = smoothstep(0.2, 0.0, disToLight.w) * 0.5;
vec3 borderColor = vec3(0.0);
for(int i = 0; i < 4; i++) {
borderColor = mix(borderColor, uColors[i], intensityBorder[i]);
}
borderColor *= 1.1;
borderColor = clamp(borderColor, 0.0, 1.0);
float intensityGlow[4];
intensityGlow[0] = smoothstep(0.9, 0.0, disToLight.x);
intensityGlow[1] = smoothstep(0.7, 0.0, disToLight.y);
intensityGlow[2] = smoothstep(0.4, 0.0, disToLight.z);
intensityGlow[3] = smoothstep(0.1, 0.0, disToLight.w) * 0.7;
vec4 breath = smoothstep(0.0, 1.0, sin(uTime * 1.0 + startPositions * PI) * 0.2 + 0.8);
vec3 glowColor = vec3(0.0);
glowColor += uColors[0] * intensityGlow[0] * breath.x;
glowColor += uColors[1] * intensityGlow[1] * breath.y;
glowColor += uColors[2] * intensityGlow[2] * breath.z;
glowColor += uColors[3] * intensityGlow[3] * breath.w * glow;
glow = pow(glow, uGlowExponent);
glow *= random(pos + uTime) * 0.1 + 1.0;
glowColor *= glow * uGlowFactor;
glowColor = clamp(glowColor, 0.0, 1.0);
vec3 color = mix(glowColor, borderColor + glowColor * 0.2, border);
float alpha = mix(glow, 1.0, border);
outColor = vec4(color, alpha);
}`;
      vertexShaderSource = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
void main() {
vUV = aUV;
gl_Position = vec4(aPosition, 0.0, 1.0);
}`;
      DEFAULT_COLORS = [
        "rgb(57, 182, 255)",
        "rgb(189, 69, 251)",
        "rgb(255, 87, 51)",
        "rgb(255, 214, 0)"
      ];
      Motion = class {
        element;
        canvas;
        options;
        running = false;
        disposed = false;
        startTime = 0;
        lastTime = 0;
        rafId = null;
        glr;
        observer;
        constructor(options = {}) {
          this.options = {
            width: options.width ?? 600,
            height: options.height ?? 600,
            ratio: options.ratio ?? window.devicePixelRatio ?? 1,
            borderWidth: options.borderWidth ?? 8,
            glowWidth: options.glowWidth ?? 200,
            borderRadius: options.borderRadius ?? 8,
            mode: options.mode ?? "light",
            ...options
          };
          this.canvas = document.createElement("canvas");
          if (this.options.classNames) {
            this.canvas.className = this.options.classNames;
          }
          if (this.options.styles) {
            Object.assign(this.canvas.style, this.options.styles);
          }
          this.canvas.style.display = "block";
          this.canvas.style.transformOrigin = "center";
          this.canvas.style.pointerEvents = "none";
          this.element = this.canvas;
          this.setupGL();
          if (!this.options.skipGreeting) this.greet();
        }
        start() {
          if (this.disposed) throw new Error("Motion instance has been disposed.");
          if (this.running) return;
          if (!this.glr) {
            console.error("WebGL resources are not initialized.");
            return;
          }
          this.running = true;
          this.startTime = performance.now();
          this.resize(this.options.width ?? 600, this.options.height ?? 600, this.options.ratio);
          this.glr.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
          this.glr.gl.useProgram(this.glr.program);
          this.glr.gl.uniform2f(this.glr.uResolution, this.canvas.width, this.canvas.height);
          this.checkGLError(this.glr.gl, "start: after initial setup");
          const loop = () => {
            if (!this.running || !this.glr) return;
            this.rafId = requestAnimationFrame(loop);
            const now = performance.now();
            const delta = now - this.lastTime;
            if (delta < 1e3 / 32) return;
            this.lastTime = now;
            const t = (now - this.startTime) * 1e-3;
            this.render(t);
          };
          this.rafId = requestAnimationFrame(loop);
        }
        pause() {
          if (this.disposed) throw new Error("Motion instance has been disposed.");
          this.running = false;
          if (this.rafId !== null) cancelAnimationFrame(this.rafId);
        }
        dispose() {
          if (this.disposed) return;
          this.disposed = true;
          this.running = false;
          if (this.rafId !== null) cancelAnimationFrame(this.rafId);
          const { gl, vao, positionBuffer, uvBuffer, program } = this.glr;
          if (vao) gl.deleteVertexArray(vao);
          if (positionBuffer) gl.deleteBuffer(positionBuffer);
          if (uvBuffer) gl.deleteBuffer(uvBuffer);
          gl.deleteProgram(program);
          if (this.observer) this.observer.disconnect();
          this.canvas.remove();
        }
        resize(width, height, ratio) {
          if (this.disposed) throw new Error("Motion instance has been disposed.");
          this.options.width = width;
          this.options.height = height;
          if (ratio) this.options.ratio = ratio;
          if (!this.running) return;
          const { gl, program, vao, positionBuffer, uvBuffer, uResolution } = this.glr;
          const dpr = ratio ?? this.options.ratio ?? window.devicePixelRatio ?? 1;
          const desiredWidth = Math.max(1, Math.floor(width * dpr));
          const desiredHeight = Math.max(1, Math.floor(height * dpr));
          this.canvas.style.width = `${width}px`;
          this.canvas.style.height = `${height}px`;
          if (this.canvas.width !== desiredWidth || this.canvas.height !== desiredHeight) {
            this.canvas.width = desiredWidth;
            this.canvas.height = desiredHeight;
          }
          gl.viewport(0, 0, this.canvas.width, this.canvas.height);
          this.checkGLError(gl, "resize: after viewport setup");
          const { positions, uvs } = computeBorderGeometry(
            this.canvas.width,
            this.canvas.height,
            this.options.borderWidth * dpr,
            this.options.glowWidth * dpr
          );
          gl.bindVertexArray(vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
          gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
          const aPosition = gl.getAttribLocation(program, "aPosition");
          gl.enableVertexAttribArray(aPosition);
          gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
          this.checkGLError(gl, "resize: after position buffer update");
          gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
          gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
          const aUV = gl.getAttribLocation(program, "aUV");
          gl.enableVertexAttribArray(aUV);
          gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 0, 0);
          this.checkGLError(gl, "resize: after UV buffer update");
          gl.useProgram(program);
          gl.uniform2f(uResolution, this.canvas.width, this.canvas.height);
          gl.uniform1f(this.glr.uBorderWidth, this.options.borderWidth * dpr);
          gl.uniform1f(this.glr.uGlowWidth, this.options.glowWidth * dpr);
          gl.uniform1f(this.glr.uBorderRadius, this.options.borderRadius * dpr);
          this.checkGLError(gl, "resize: after uniform updates");
          const now = performance.now();
          this.lastTime = now;
          const t = (now - this.startTime) * 1e-3;
          this.render(t);
        }
        /**
         * Automatically resizes the canvas to match the dimensions of the given element.
         * @note using ResizeObserver
         */
        autoResize(sourceElement) {
          if (this.observer) {
            this.observer.disconnect();
          }
          this.observer = new ResizeObserver(() => {
            const rect = sourceElement.getBoundingClientRect();
            this.resize(rect.width, rect.height);
          });
          this.observer.observe(sourceElement);
        }
        fadeIn() {
          if (this.disposed) throw new Error("Motion instance has been disposed.");
          return new Promise((resolve, reject) => {
            const animation = this.canvas.animate(
              [
                { opacity: 0, transform: "scale(1.2)" },
                { opacity: 1, transform: "scale(1)" }
              ],
              { duration: 300, easing: "ease-out", fill: "forwards" }
            );
            animation.onfinish = () => resolve();
            animation.oncancel = () => reject("canceled");
          });
        }
        fadeOut() {
          if (this.disposed) throw new Error("Motion instance has been disposed.");
          return new Promise((resolve, reject) => {
            const animation = this.canvas.animate(
              [
                { opacity: 1, transform: "scale(1)" },
                { opacity: 0, transform: "scale(1.2)" }
              ],
              { duration: 300, easing: "ease-in", fill: "forwards" }
            );
            animation.onfinish = () => resolve();
            animation.oncancel = () => reject("canceled");
          });
        }
        checkGLError(gl, context) {
          let error40 = gl.getError();
          if (error40 !== gl.NO_ERROR) {
            console.group(`\u{1F534} WebGL Error in ${context}`);
            while (error40 !== gl.NO_ERROR) {
              const errorName = this.getGLErrorName(gl, error40);
              console.error(`${errorName} (0x${error40.toString(16)})`);
              error40 = gl.getError();
            }
            console.groupEnd();
          }
        }
        getGLErrorName(gl, error40) {
          switch (error40) {
            case gl.INVALID_ENUM:
              return "INVALID_ENUM";
            case gl.INVALID_VALUE:
              return "INVALID_VALUE";
            case gl.INVALID_OPERATION:
              return "INVALID_OPERATION";
            case gl.INVALID_FRAMEBUFFER_OPERATION:
              return "INVALID_FRAMEBUFFER_OPERATION";
            case gl.OUT_OF_MEMORY:
              return "OUT_OF_MEMORY";
            case gl.CONTEXT_LOST_WEBGL:
              return "CONTEXT_LOST_WEBGL";
            default:
              return "UNKNOWN_ERROR";
          }
        }
        setupGL() {
          const gl = this.canvas.getContext("webgl2", { antialias: false, alpha: true });
          if (!gl) {
            throw new Error("WebGL2 is required but not available.");
          }
          const program = createProgram(gl, vertexShaderSource, fragmentShaderSource);
          this.checkGLError(gl, "setupGL: after createProgram");
          const vao = gl.createVertexArray();
          gl.bindVertexArray(vao);
          this.checkGLError(gl, "setupGL: after VAO creation");
          const pw = this.canvas.width || 2;
          const ph = this.canvas.height || 2;
          const { positions, uvs } = computeBorderGeometry(
            pw,
            ph,
            this.options.borderWidth,
            this.options.glowWidth
          );
          const positionBuffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
          gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
          const aPosition = gl.getAttribLocation(program, "aPosition");
          gl.enableVertexAttribArray(aPosition);
          gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
          this.checkGLError(gl, "setupGL: after position buffer setup");
          const uvBuffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
          gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
          const aUV = gl.getAttribLocation(program, "aUV");
          gl.enableVertexAttribArray(aUV);
          gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 0, 0);
          this.checkGLError(gl, "setupGL: after UV buffer setup");
          const uResolution = gl.getUniformLocation(program, "uResolution");
          const uTime = gl.getUniformLocation(program, "uTime");
          const uBorderWidth = gl.getUniformLocation(program, "uBorderWidth");
          const uGlowWidth = gl.getUniformLocation(program, "uGlowWidth");
          const uBorderRadius = gl.getUniformLocation(program, "uBorderRadius");
          const uColors = gl.getUniformLocation(program, "uColors");
          const uGlowExponent = gl.getUniformLocation(program, "uGlowExponent");
          const uGlowFactor = gl.getUniformLocation(program, "uGlowFactor");
          gl.useProgram(program);
          gl.uniform1f(uBorderWidth, this.options.borderWidth);
          gl.uniform1f(uGlowWidth, this.options.glowWidth);
          gl.uniform1f(uBorderRadius, this.options.borderRadius);
          if (this.options.mode === "dark") {
            gl.uniform1f(uGlowExponent, 2);
            gl.uniform1f(uGlowFactor, 1.8);
          } else {
            gl.uniform1f(uGlowExponent, 1);
            gl.uniform1f(uGlowFactor, 1);
          }
          const colorVecs = (this.options.colors || DEFAULT_COLORS).map(parseColor);
          for (let i = 0; i < colorVecs.length; i++) {
            gl.uniform3f(gl.getUniformLocation(program, `uColors[${i}]`), ...colorVecs[i]);
          }
          this.checkGLError(gl, "setupGL: after uniform setup");
          gl.bindVertexArray(null);
          gl.bindBuffer(gl.ARRAY_BUFFER, null);
          this.glr = {
            gl,
            program,
            vao,
            positionBuffer,
            uvBuffer,
            uResolution,
            uTime,
            uBorderWidth,
            uGlowWidth,
            uBorderRadius,
            uColors
          };
        }
        render(t) {
          if (!this.glr) return;
          const { gl, program, vao, uTime } = this.glr;
          gl.useProgram(program);
          gl.bindVertexArray(vao);
          gl.uniform1f(uTime, t);
          gl.disable(gl.DEPTH_TEST);
          gl.disable(gl.CULL_FACE);
          gl.disable(gl.BLEND);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.drawArrays(gl.TRIANGLES, 0, 24);
          this.checkGLError(gl, "render: after draw call");
          gl.bindVertexArray(null);
        }
        greet() {
          console.log(
            `%c\u{1F308} ai-motion ${"0.4.8"} \u{1F308}`,
            "background: linear-gradient(90deg, #39b6ff, #bd45fb, #ff5733, #ffd600); color: white; text-shadow: 0 0 2px rgba(0, 0, 0, 0.2); font-weight: bold; font-size: 1em; padding: 2px 12px; border-radius: 6px;"
          );
        }
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/@page-agent/page-controller/dist/lib/SimulatorMask-Dq2GJqJc.js
  var SimulatorMask_Dq2GJqJc_exports = {};
  __export(SimulatorMask_Dq2GJqJc_exports, {
    SimulatorMask: () => SimulatorMask
  });
  function isPageDark() {
    try {
      if (hasDarkModeClass()) return true;
      if (hasDarkModeDataAttribute()) return true;
      if (isColorSchemeDark()) return true;
      if (isBackgroundDark()) return true;
      if (isMainContentBackgroundDark()) return true;
      if (isTextColorLight()) return true;
      return false;
    } catch (error40) {
      console.warn("Error determining if page is dark:", error40);
      return false;
    }
  }
  function hasDarkModeClass() {
    const DEFAULT_DARK_MODE_CLASSES = [
      "dark",
      "dark-mode",
      "theme-dark",
      "night",
      "night-mode"
    ];
    const htmlElement = document.documentElement;
    const bodyElement = document.body || document.documentElement;
    for (const className of DEFAULT_DARK_MODE_CLASSES) if (htmlElement.classList.contains(className) || bodyElement?.classList.contains(className)) return true;
    return false;
  }
  function hasDarkModeDataAttribute() {
    const htmlElement = document.documentElement;
    const bodyElement = document.body || document.documentElement;
    for (const attr of [
      "data-theme",
      "data-color-mode",
      "data-bs-theme",
      "data-mui-color-scheme"
    ]) {
      const bodyValue = bodyElement?.getAttribute(attr);
      const htmlValue = htmlElement.getAttribute(attr);
      if (bodyValue?.toLowerCase() === "dark" || htmlValue?.toLowerCase() === "dark") return true;
    }
    return false;
  }
  function isColorSchemeDark() {
    const metaContent = document.querySelector('meta[name="color-scheme"]')?.content.toLowerCase();
    if (metaContent === "dark" || metaContent === "only dark") return true;
    const colorScheme = window.getComputedStyle(document.documentElement).getPropertyValue("color-scheme").trim().toLowerCase();
    return colorScheme === "dark" || colorScheme === "only dark";
  }
  function isBackgroundDark() {
    const htmlStyle = window.getComputedStyle(document.documentElement);
    const bodyStyle = window.getComputedStyle(document.body || document.documentElement);
    const htmlBgColor = htmlStyle.backgroundColor;
    const bodyBgColor = bodyStyle.backgroundColor;
    if (isColorDark(bodyBgColor)) return true;
    else if (bodyBgColor === "transparent" || bodyBgColor.startsWith("rgba(0, 0, 0, 0)")) return isColorDark(htmlBgColor);
    return false;
  }
  function isTextColorLight() {
    const LIGHT_TEXT_LUMINANCE = 200;
    const luminance = getLuminance(window.getComputedStyle(document.body || document.documentElement).color);
    return luminance !== null && luminance > LIGHT_TEXT_LUMINANCE;
  }
  function isMainContentBackgroundDark() {
    const { innerWidth: vw, innerHeight: vh } = window;
    const minArea = vw * vh * 0.5;
    for (const selector of [
      "#app",
      "#root",
      "#__next"
    ]) {
      const el = document.querySelector(selector);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width * rect.height < minArea) continue;
      if (isColorDark(window.getComputedStyle(el).backgroundColor)) return true;
    }
    return false;
  }
  function parseRgbColor(colorString) {
    const rgbMatch = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(colorString);
    if (!rgbMatch) return null;
    return {
      r: parseInt(rgbMatch[1]),
      g: parseInt(rgbMatch[2]),
      b: parseInt(rgbMatch[3])
    };
  }
  function getLuminance(colorString) {
    if (!colorString || colorString === "transparent" || colorString.startsWith("rgba(0, 0, 0, 0)")) return null;
    const rgb = parseRgbColor(colorString);
    if (!rgb) return null;
    return 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b;
  }
  function isColorDark(colorString, threshold = 128) {
    const luminance = getLuminance(colorString);
    return luminance !== null && luminance < threshold;
  }
  var SimulatorMask_module_default, cursor_module_default, SimulatorMask;
  var init_SimulatorMask_Dq2GJqJc = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/@page-agent/page-controller/dist/lib/SimulatorMask-Dq2GJqJc.js"() {
      init_Motion();
      (function() {
        try {
          if (typeof document != "undefined") {
            var elementStyle = document.createElement("style");
            elementStyle.appendChild(document.createTextNode(`._wrapper_1ooyb_1 {
	position: fixed;
	inset: 0;
	z-index: 2147483641; /* \u786E\u4FDD\u5728\u6240\u6709\u5143\u7D20\u4E4B\u4E0A\uFF0C\u9664\u4E86 panel */
	cursor: wait;
	overflow: hidden;

	display: none;
}

._wrapper_1ooyb_1._visible_1ooyb_11 {
	display: block;
}
/* AI \u5149\u6807\u6837\u5F0F */
._cursor_1dgwb_2 {
	position: absolute;
	width: var(--cursor-size, 75px);
	height: var(--cursor-size, 75px);
	pointer-events: none;
	z-index: 10000;
}

._cursorBorder_1dgwb_10 {
	position: absolute;
	width: 100%;
	height: 100%;
	background: linear-gradient(45deg, rgb(57, 182, 255), rgb(189, 69, 251));
	mask-image: url("data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%20100%20100'%20fill='none'%3e%3cg%3e%3cpath%20d='M%2015%2042%20L%2015%2036.99%20Q%2015%2031.99%2023.7%2031.99%20L%2028.05%2031.99%20Q%2032.41%2031.99%2032.41%2021.99%20L%2032.41%2017%20Q%2032.41%2012%2041.09%2016.95%20L%2076.31%2037.05%20Q%2085%2042%2076.31%2046.95%20L%2041.09%2067.05%20Q%2032.41%2072%2032.41%2062.01%20L%2032.41%2057.01%20Q%2032.41%2052.01%2023.7%2052.01%20L%2019.35%2052.01%20Q%2015%2052.01%2015%2047.01%20Z'%20fill='none'%20stroke='%23000000'%20stroke-width='6'%20stroke-miterlimit='10'%20style='stroke:%20light-dark(rgb(0,%200,%200),%20rgb(255,%20255,%20255));'/%3e%3c/g%3e%3c/svg%3e");
	mask-size: 100% 100%;
	mask-repeat: no-repeat;

	transform-origin: center;
	transform: rotate(-135deg) scale(1.2);
	margin-left: -10px;
	margin-top: -18px;
}

._cursorFilling_1dgwb_25 {
	position: absolute;
	width: 100%;
	height: 100%;
	background: url("data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%20100%20100'%3e%3cdefs%3e%3c/defs%3e%3cg%20xmlns='http://www.w3.org/2000/svg'%20style='filter:%20drop-shadow(light-dark(rgba(0,%200,%200,%200.4),%20rgba(237,%20237,%20237,%200.4))%203px%204px%204px);'%3e%3cpath%20d='M%2015%2042%20L%2015%2036.99%20Q%2015%2031.99%2023.7%2031.99%20L%2028.05%2031.99%20Q%2032.41%2031.99%2032.41%2021.99%20L%2032.41%2017%20Q%2032.41%2012%2041.09%2016.95%20L%2076.31%2037.05%20Q%2085%2042%2076.31%2046.95%20L%2041.09%2067.05%20Q%2032.41%2072%2032.41%2062.01%20L%2032.41%2057.01%20Q%2032.41%2052.01%2023.7%2052.01%20L%2019.35%2052.01%20Q%2015%2052.01%2015%2047.01%20Z'%20fill='%23ffffff'%20stroke='none'%20style='fill:%20%23ffffff;'/%3e%3c/g%3e%3c/svg%3e");
	background-size: 100% 100%;
	background-repeat: no-repeat;

	transform-origin: center;
	transform: rotate(-135deg) scale(1.2);
	margin-left: -10px;
	margin-top: -18px;
}

._cursorRipple_1dgwb_39 {
	position: absolute;
	width: 100%;
	height: 100%;
	pointer-events: none;
	margin-left: -50%;
	margin-top: -50%;

	&::after {
		content: '';
		opacity: 0;
		position: absolute;
		inset: 0;
		border: 4px solid rgba(57, 182, 255, 1);
		border-radius: 50%;
	}
}

._cursor_1dgwb_2._clicking_1dgwb_57 ._cursorRipple_1dgwb_39::after {
	animation: _cursor-ripple_1dgwb_1 300ms ease-out forwards;
}

@keyframes _cursor-ripple_1dgwb_1 {
	0% {
		transform: scale(0);
		opacity: 1;
	}
	100% {
		transform: scale(2);
		opacity: 0;
	}
}`));
            document.head.appendChild(elementStyle);
          }
        } catch (e) {
          console.error("vite-plugin-css-injected-by-js", e);
        }
      })();
      SimulatorMask_module_default = {
        wrapper: "_wrapper_1ooyb_1",
        visible: "_visible_1ooyb_11"
      };
      cursor_module_default = {
        cursor: "_cursor_1dgwb_2",
        cursorBorder: "_cursorBorder_1dgwb_10",
        cursorFilling: "_cursorFilling_1dgwb_25",
        cursorRipple: "_cursorRipple_1dgwb_39",
        clicking: "_clicking_1dgwb_57",
        "cursor-ripple": "_cursor-ripple_1dgwb_1"
      };
      SimulatorMask = class extends EventTarget {
        shown = false;
        wrapper = document.createElement("div");
        motion = null;
        #disposed = false;
        #cursor = document.createElement("div");
        #currentCursorX = 0;
        #currentCursorY = 0;
        #targetCursorX = 0;
        #targetCursorY = 0;
        constructor() {
          super();
          this.wrapper.id = "page-agent-runtime_simulator-mask";
          this.wrapper.className = SimulatorMask_module_default.wrapper;
          this.wrapper.setAttribute("data-browser-use-ignore", "true");
          this.wrapper.setAttribute("data-page-agent-ignore", "true");
          try {
            const motion = new Motion({
              mode: isPageDark() ? "dark" : "light",
              styles: {
                position: "absolute",
                inset: "0"
              }
            });
            this.motion = motion;
            this.wrapper.appendChild(motion.element);
            motion.autoResize(this.wrapper);
          } catch (e) {
            console.warn("[SimulatorMask] Motion overlay unavailable:", e);
          }
          this.wrapper.addEventListener("click", (e) => {
            e.stopPropagation();
            e.preventDefault();
          });
          this.wrapper.addEventListener("mousedown", (e) => {
            e.stopPropagation();
            e.preventDefault();
          });
          this.wrapper.addEventListener("mouseup", (e) => {
            e.stopPropagation();
            e.preventDefault();
          });
          this.wrapper.addEventListener("mousemove", (e) => {
            e.stopPropagation();
            e.preventDefault();
          });
          this.wrapper.addEventListener("wheel", (e) => {
            e.stopPropagation();
            e.preventDefault();
          });
          this.wrapper.addEventListener("keydown", (e) => {
            e.stopPropagation();
            e.preventDefault();
          });
          this.wrapper.addEventListener("keyup", (e) => {
            e.stopPropagation();
            e.preventDefault();
          });
          this.#createCursor();
          document.body.appendChild(this.wrapper);
          this.#moveCursorToTarget();
          const movePointerToListener = (event) => {
            const { x, y } = event.detail;
            this.setCursorPosition(x, y);
          };
          const clickPointerListener = () => {
            this.triggerClickAnimation();
          };
          const enablePassThroughListener = () => {
            this.wrapper.style.pointerEvents = "none";
          };
          const disablePassThroughListener = () => {
            this.wrapper.style.pointerEvents = "auto";
          };
          window.addEventListener("PageAgent::MovePointerTo", movePointerToListener);
          window.addEventListener("PageAgent::ClickPointer", clickPointerListener);
          window.addEventListener("PageAgent::EnablePassThrough", enablePassThroughListener);
          window.addEventListener("PageAgent::DisablePassThrough", disablePassThroughListener);
          this.addEventListener("dispose", () => {
            window.removeEventListener("PageAgent::MovePointerTo", movePointerToListener);
            window.removeEventListener("PageAgent::ClickPointer", clickPointerListener);
            window.removeEventListener("PageAgent::EnablePassThrough", enablePassThroughListener);
            window.removeEventListener("PageAgent::DisablePassThrough", disablePassThroughListener);
          });
        }
        #createCursor() {
          this.#cursor.className = cursor_module_default.cursor;
          const rippleContainer = document.createElement("div");
          rippleContainer.className = cursor_module_default.cursorRipple;
          this.#cursor.appendChild(rippleContainer);
          const fillingLayer = document.createElement("div");
          fillingLayer.className = cursor_module_default.cursorFilling;
          this.#cursor.appendChild(fillingLayer);
          const borderLayer = document.createElement("div");
          borderLayer.className = cursor_module_default.cursorBorder;
          this.#cursor.appendChild(borderLayer);
          this.wrapper.appendChild(this.#cursor);
        }
        #moveCursorToTarget() {
          if (this.#disposed) return;
          const newX = this.#currentCursorX + (this.#targetCursorX - this.#currentCursorX) * 0.2;
          const newY = this.#currentCursorY + (this.#targetCursorY - this.#currentCursorY) * 0.2;
          const xDistance = Math.abs(newX - this.#targetCursorX);
          if (xDistance > 0) {
            if (xDistance < 2) this.#currentCursorX = this.#targetCursorX;
            else this.#currentCursorX = newX;
            this.#cursor.style.left = `${this.#currentCursorX}px`;
          }
          const yDistance = Math.abs(newY - this.#targetCursorY);
          if (yDistance > 0) {
            if (yDistance < 2) this.#currentCursorY = this.#targetCursorY;
            else this.#currentCursorY = newY;
            this.#cursor.style.top = `${this.#currentCursorY}px`;
          }
          requestAnimationFrame(() => this.#moveCursorToTarget());
        }
        setCursorPosition(x, y) {
          if (this.#disposed) return;
          this.#targetCursorX = x;
          this.#targetCursorY = y;
        }
        triggerClickAnimation() {
          if (this.#disposed) return;
          this.#cursor.classList.remove(cursor_module_default.clicking);
          this.#cursor.getBoundingClientRect();
          this.#cursor.classList.add(cursor_module_default.clicking);
        }
        show() {
          if (this.shown || this.#disposed) return;
          this.shown = true;
          this.motion?.start();
          this.motion?.fadeIn();
          this.wrapper.classList.add(SimulatorMask_module_default.visible);
          this.#currentCursorX = window.innerWidth / 2;
          this.#currentCursorY = window.innerHeight / 2;
          this.#targetCursorX = this.#currentCursorX;
          this.#targetCursorY = this.#currentCursorY;
          this.#cursor.style.left = `${this.#currentCursorX}px`;
          this.#cursor.style.top = `${this.#currentCursorY}px`;
        }
        hide() {
          if (!this.shown || this.#disposed) return;
          this.shown = false;
          this.motion?.fadeOut();
          this.motion?.pause();
          this.#cursor.classList.remove(cursor_module_default.clicking);
          setTimeout(() => {
            this.wrapper.classList.remove(SimulatorMask_module_default.visible);
          }, 800);
        }
        dispose() {
          this.#disposed = true;
          this.motion?.dispose();
          this.wrapper.remove();
          this.dispatchEvent(new Event("dispose"));
        }
      };
    }
  });

  // ../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/@page-agent/page-controller/dist/lib/page-controller.js
  var page_controller_exports = {};
  __export(page_controller_exports, {
    PageController: () => PageController,
    clickElement: () => clickElement,
    getElementByIndex: () => getElementByIndex,
    inputTextElement: () => inputTextElement,
    scrollHorizontally: () => scrollHorizontally,
    scrollIntoViewIfNeeded: () => scrollIntoViewIfNeeded,
    scrollVertically: () => scrollVertically,
    selectOptionElement: () => selectOptionElement
  });
  function isHTMLElement(el) {
    return !!el && el.nodeType === 1;
  }
  function isInputElement2(el) {
    return el?.nodeType === 1 && el.tagName === "INPUT";
  }
  function isTextAreaElement(el) {
    return el?.nodeType === 1 && el.tagName === "TEXTAREA";
  }
  function isSelectElement2(el) {
    return el?.nodeType === 1 && el.tagName === "SELECT";
  }
  function isAnchorElement(el) {
    return el?.nodeType === 1 && el.tagName === "A";
  }
  function getIframeOffset(element) {
    const frame = element.ownerDocument.defaultView?.frameElement;
    if (!frame) return {
      x: 0,
      y: 0
    };
    const rect = frame.getBoundingClientRect();
    return {
      x: rect.left,
      y: rect.top
    };
  }
  function getNativeValueSetter(element) {
    return Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value").set;
  }
  async function waitFor2(seconds) {
    await new Promise((resolve) => setTimeout(resolve, seconds * 1e3));
  }
  async function movePointerToElement(element, x, y) {
    const offset = getIframeOffset(element);
    window.dispatchEvent(new CustomEvent("PageAgent::MovePointerTo", { detail: {
      x: x + offset.x,
      y: y + offset.y
    } }));
    await waitFor2(0.3);
  }
  async function clickPointer() {
    window.dispatchEvent(new CustomEvent("PageAgent::ClickPointer"));
  }
  async function enablePassThrough() {
    window.dispatchEvent(new CustomEvent("PageAgent::EnablePassThrough"));
  }
  async function disablePassThrough() {
    window.dispatchEvent(new CustomEvent("PageAgent::DisablePassThrough"));
  }
  function getElementByIndex(selectorMap, index) {
    const interactiveNode = selectorMap.get(index);
    if (!interactiveNode) throw new Error(`No interactive element found at index ${index}`);
    const element = interactiveNode.ref;
    if (!element) throw new Error(`Element at index ${index} does not have a reference`);
    if (!isHTMLElement(element)) throw new Error(`Element at index ${index} is not an HTMLElement`);
    return element;
  }
  function blurLastClickedElement() {
    if (lastClickedElement) {
      lastClickedElement.dispatchEvent(new PointerEvent("pointerout", { bubbles: true }));
      lastClickedElement.dispatchEvent(new PointerEvent("pointerleave", { bubbles: false }));
      lastClickedElement.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
      lastClickedElement.dispatchEvent(new MouseEvent("mouseleave", { bubbles: false }));
      lastClickedElement.blur();
      lastClickedElement = null;
    }
  }
  async function clickElement(element) {
    blurLastClickedElement();
    lastClickedElement = element;
    await scrollIntoViewIfNeeded(element);
    const frame = element.ownerDocument.defaultView?.frameElement;
    if (frame) await scrollIntoViewIfNeeded(frame);
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    await movePointerToElement(element, x, y);
    await clickPointer();
    await waitFor2(0.1);
    const doc = element.ownerDocument;
    await enablePassThrough();
    const hitTarget = doc.elementFromPoint(x, y);
    await disablePassThrough();
    const target = hitTarget instanceof HTMLElement && element.contains(hitTarget) ? hitTarget : element;
    const pointerOpts = {
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y,
      pointerType: "mouse"
    };
    const mouseOpts = {
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y,
      button: 0
    };
    target.dispatchEvent(new PointerEvent("pointerover", pointerOpts));
    target.dispatchEvent(new PointerEvent("pointerenter", {
      ...pointerOpts,
      bubbles: false
    }));
    target.dispatchEvent(new MouseEvent("mouseover", mouseOpts));
    target.dispatchEvent(new MouseEvent("mouseenter", {
      ...mouseOpts,
      bubbles: false
    }));
    target.dispatchEvent(new PointerEvent("pointerdown", pointerOpts));
    target.dispatchEvent(new MouseEvent("mousedown", mouseOpts));
    element.focus({ preventScroll: true });
    target.dispatchEvent(new PointerEvent("pointerup", pointerOpts));
    target.dispatchEvent(new MouseEvent("mouseup", mouseOpts));
    target.click();
    await waitFor2(0.2);
  }
  async function inputTextElement(element, text) {
    const isContentEditable = element.isContentEditable;
    if (!isInputElement2(element) && !isTextAreaElement(element) && !isContentEditable) throw new Error("Element is not an input, textarea, or contenteditable");
    await clickElement(element);
    if (isContentEditable) {
      if (element.dispatchEvent(new InputEvent("beforeinput", {
        bubbles: true,
        cancelable: true,
        inputType: "deleteContent"
      }))) {
        element.innerText = "";
        element.dispatchEvent(new InputEvent("input", {
          bubbles: true,
          inputType: "deleteContent"
        }));
      }
      if (element.dispatchEvent(new InputEvent("beforeinput", {
        bubbles: true,
        cancelable: true,
        inputType: "insertText",
        data: text
      }))) {
        element.innerText = text;
        element.dispatchEvent(new InputEvent("input", {
          bubbles: true,
          inputType: "insertText",
          data: text
        }));
      }
      if (!(element.innerText.trim() === text.trim())) {
        element.focus();
        const doc = element.ownerDocument;
        const selection = (doc.defaultView || window).getSelection();
        const range = doc.createRange();
        range.selectNodeContents(element);
        selection?.removeAllRanges();
        selection?.addRange(range);
        doc.execCommand("delete", false);
        doc.execCommand("insertText", false, text);
      }
      element.dispatchEvent(new Event("change", { bubbles: true }));
      element.blur();
    } else getNativeValueSetter(element).call(element, text);
    if (!isContentEditable) element.dispatchEvent(new Event("input", { bubbles: true }));
    await waitFor2(0.1);
  }
  async function selectOptionElement(selectElement, optionText) {
    if (!isSelectElement2(selectElement)) throw new Error("Element is not a select element");
    const option = Array.from(selectElement.options).find((opt) => opt.textContent?.trim() === optionText.trim());
    if (!option) throw new Error(`Option with text "${optionText}" not found in select element`);
    selectElement.value = option.value;
    selectElement.dispatchEvent(new Event("change", { bubbles: true }));
    await waitFor2(0.1);
  }
  async function scrollIntoViewIfNeeded(element) {
    const el = element;
    if (typeof el.scrollIntoViewIfNeeded === "function") el.scrollIntoViewIfNeeded();
    else element.scrollIntoView({
      behavior: "auto",
      block: "center",
      inline: "nearest"
    });
  }
  async function scrollVertically(scroll_amount, element) {
    if (element) {
      const targetElement = element;
      let currentElement = targetElement;
      let scrollSuccess = false;
      let scrolledElement = null;
      let scrollDelta = 0;
      let attempts = 0;
      const dy2 = scroll_amount;
      while (currentElement && attempts < 10) {
        const computedStyle = window.getComputedStyle(currentElement);
        const hasScrollableY = /(auto|scroll|overlay)/.test(computedStyle.overflowY) || computedStyle.scrollbarWidth && computedStyle.scrollbarWidth !== "auto" || computedStyle.scrollbarGutter && computedStyle.scrollbarGutter !== "auto";
        const canScrollVertically = currentElement.scrollHeight > currentElement.clientHeight;
        if (hasScrollableY && canScrollVertically) {
          const beforeScroll = currentElement.scrollTop;
          const maxScroll = currentElement.scrollHeight - currentElement.clientHeight;
          let scrollAmount = dy2 / 3;
          if (scrollAmount > 0) scrollAmount = Math.min(scrollAmount, maxScroll - beforeScroll);
          else scrollAmount = Math.max(scrollAmount, -beforeScroll);
          currentElement.scrollTop = beforeScroll + scrollAmount;
          const actualScrollDelta = currentElement.scrollTop - beforeScroll;
          if (Math.abs(actualScrollDelta) > 0.5) {
            scrollSuccess = true;
            scrolledElement = currentElement;
            scrollDelta = actualScrollDelta;
            break;
          }
        }
        if (currentElement === document.body || currentElement === document.documentElement) break;
        currentElement = currentElement.parentElement;
        attempts++;
      }
      if (scrollSuccess) return `Scrolled container (${scrolledElement?.tagName}) by ${scrollDelta}px`;
      else return `No scrollable container found for element (${targetElement.tagName})`;
    }
    const dy = scroll_amount;
    const bigEnough = (el2) => el2.clientHeight >= window.innerHeight * 0.5;
    const canScroll = (el2) => Boolean(el2 && /(auto|scroll|overlay)/.test(getComputedStyle(el2).overflowY) && el2.scrollHeight > el2.clientHeight && bigEnough(el2));
    let el = document.activeElement;
    while (el && !canScroll(el) && el !== document.body) el = el.parentElement;
    el = canScroll(el) ? el : Array.from(document.querySelectorAll("*")).find(canScroll) || document.scrollingElement || document.documentElement;
    if (el === document.scrollingElement || el === document.documentElement || el === document.body) {
      const scrollBefore = window.scrollY;
      const scrollMax = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollBy(0, dy);
      const scrollAfter = window.scrollY;
      const scrolled = scrollAfter - scrollBefore;
      if (Math.abs(scrolled) < 1) return dy > 0 ? `\u26A0\uFE0F Already at the bottom of the page, cannot scroll down further.` : `\u26A0\uFE0F Already at the top of the page, cannot scroll up further.`;
      const reachedBottom = dy > 0 && scrollAfter >= scrollMax - 1;
      const reachedTop = dy < 0 && scrollAfter <= 1;
      if (reachedBottom) return `\u2705 Scrolled page by ${scrolled}px. Reached the bottom of the page.`;
      if (reachedTop) return `\u2705 Scrolled page by ${scrolled}px. Reached the top of the page.`;
      return `\u2705 Scrolled page by ${scrolled}px.`;
    } else {
      const warningMsg = `The document is not scrollable. Falling back to container scroll.`;
      console.log(`[PageController] ${warningMsg}`);
      const scrollBefore = el.scrollTop;
      const scrollMax = el.scrollHeight - el.clientHeight;
      el.scrollBy({
        top: dy,
        behavior: "smooth"
      });
      await waitFor2(0.1);
      const scrollAfter = el.scrollTop;
      const scrolled = scrollAfter - scrollBefore;
      if (Math.abs(scrolled) < 1) return dy > 0 ? `\u26A0\uFE0F ${warningMsg} Already at the bottom of container (${el.tagName}), cannot scroll down further.` : `\u26A0\uFE0F ${warningMsg} Already at the top of container (${el.tagName}), cannot scroll up further.`;
      const reachedBottom = dy > 0 && scrollAfter >= scrollMax - 1;
      const reachedTop = dy < 0 && scrollAfter <= 1;
      if (reachedBottom) return `\u2705 ${warningMsg} Scrolled container (${el.tagName}) by ${scrolled}px. Reached the bottom.`;
      if (reachedTop) return `\u2705 ${warningMsg} Scrolled container (${el.tagName}) by ${scrolled}px. Reached the top.`;
      return `\u2705 ${warningMsg} Scrolled container (${el.tagName}) by ${scrolled}px.`;
    }
  }
  async function scrollHorizontally(scroll_amount, element) {
    if (element) {
      const targetElement = element;
      let currentElement = targetElement;
      let scrollSuccess = false;
      let scrolledElement = null;
      let scrollDelta = 0;
      let attempts = 0;
      const dx2 = scroll_amount;
      while (currentElement && attempts < 10) {
        const computedStyle = window.getComputedStyle(currentElement);
        const hasScrollableX = /(auto|scroll|overlay)/.test(computedStyle.overflowX) || computedStyle.scrollbarWidth && computedStyle.scrollbarWidth !== "auto" || computedStyle.scrollbarGutter && computedStyle.scrollbarGutter !== "auto";
        const canScrollHorizontally = currentElement.scrollWidth > currentElement.clientWidth;
        if (hasScrollableX && canScrollHorizontally) {
          const beforeScroll = currentElement.scrollLeft;
          const maxScroll = currentElement.scrollWidth - currentElement.clientWidth;
          let scrollAmount = dx2 / 3;
          if (scrollAmount > 0) scrollAmount = Math.min(scrollAmount, maxScroll - beforeScroll);
          else scrollAmount = Math.max(scrollAmount, -beforeScroll);
          currentElement.scrollLeft = beforeScroll + scrollAmount;
          const actualScrollDelta = currentElement.scrollLeft - beforeScroll;
          if (Math.abs(actualScrollDelta) > 0.5) {
            scrollSuccess = true;
            scrolledElement = currentElement;
            scrollDelta = actualScrollDelta;
            break;
          }
        }
        if (currentElement === document.body || currentElement === document.documentElement) break;
        currentElement = currentElement.parentElement;
        attempts++;
      }
      if (scrollSuccess) return `Scrolled container (${scrolledElement?.tagName}) horizontally by ${scrollDelta}px`;
      else return `No horizontally scrollable container found for element (${targetElement.tagName})`;
    }
    const dx = scroll_amount;
    const bigEnough = (el2) => el2.clientWidth >= window.innerWidth * 0.5;
    const canScroll = (el2) => Boolean(el2 && /(auto|scroll|overlay)/.test(getComputedStyle(el2).overflowX) && el2.scrollWidth > el2.clientWidth && bigEnough(el2));
    let el = document.activeElement;
    while (el && !canScroll(el) && el !== document.body) el = el.parentElement;
    el = canScroll(el) ? el : Array.from(document.querySelectorAll("*")).find(canScroll) || document.scrollingElement || document.documentElement;
    if (el === document.scrollingElement || el === document.documentElement || el === document.body) {
      const scrollBefore = window.scrollX;
      const scrollMax = document.documentElement.scrollWidth - window.innerWidth;
      window.scrollBy(dx, 0);
      const scrollAfter = window.scrollX;
      const scrolled = scrollAfter - scrollBefore;
      if (Math.abs(scrolled) < 1) return dx > 0 ? `\u26A0\uFE0F Already at the right edge of the page, cannot scroll right further.` : `\u26A0\uFE0F Already at the left edge of the page, cannot scroll left further.`;
      const reachedRight = dx > 0 && scrollAfter >= scrollMax - 1;
      const reachedLeft = dx < 0 && scrollAfter <= 1;
      if (reachedRight) return `\u2705 Scrolled page by ${scrolled}px. Reached the right edge of the page.`;
      if (reachedLeft) return `\u2705 Scrolled page by ${scrolled}px. Reached the left edge of the page.`;
      return `\u2705 Scrolled page horizontally by ${scrolled}px.`;
    } else {
      const warningMsg = `The document is not scrollable. Falling back to container scroll.`;
      console.log(`[PageController] ${warningMsg}`);
      const scrollBefore = el.scrollLeft;
      const scrollMax = el.scrollWidth - el.clientWidth;
      el.scrollBy({
        left: dx,
        behavior: "smooth"
      });
      await waitFor2(0.1);
      const scrollAfter = el.scrollLeft;
      const scrolled = scrollAfter - scrollBefore;
      if (Math.abs(scrolled) < 1) return dx > 0 ? `\u26A0\uFE0F ${warningMsg} Already at the right edge of container (${el.tagName}), cannot scroll right further.` : `\u26A0\uFE0F ${warningMsg} Already at the left edge of container (${el.tagName}), cannot scroll left further.`;
      const reachedRight = dx > 0 && scrollAfter >= scrollMax - 1;
      const reachedLeft = dx < 0 && scrollAfter <= 1;
      if (reachedRight) return `\u2705 ${warningMsg} Scrolled container (${el.tagName}) by ${scrolled}px. Reached the right edge.`;
      if (reachedLeft) return `\u2705 ${warningMsg} Scrolled container (${el.tagName}) by ${scrolled}px. Reached the left edge.`;
      return `\u2705 ${warningMsg} Scrolled container (${el.tagName}) horizontally by ${scrolled}px.`;
    }
  }
  function resolveViewportExpansion(viewportExpansion) {
    return viewportExpansion ?? DEFAULT_VIEWPORT_EXPANSION;
  }
  function getFlatTree(config2) {
    const viewportExpansion = resolveViewportExpansion(config2.viewportExpansion);
    const interactiveBlacklist = [];
    for (const item of config2.interactiveBlacklist || []) if (typeof item === "function") interactiveBlacklist.push(item());
    else interactiveBlacklist.push(item);
    const interactiveWhitelist = [];
    for (const item of config2.interactiveWhitelist || []) if (typeof item === "function") interactiveWhitelist.push(item());
    else interactiveWhitelist.push(item);
    const elements = dom_tree_default({
      doHighlightElements: true,
      debugMode: true,
      focusHighlightIndex: -1,
      viewportExpansion,
      interactiveBlacklist,
      interactiveWhitelist,
      highlightOpacity: config2.highlightOpacity ?? 0,
      highlightLabelOpacity: config2.highlightLabelOpacity ?? 0.1
    });
    const currentUrl = window.location.href;
    for (const nodeId in elements.map) {
      const node = elements.map[nodeId];
      if (node.isInteractive && node.ref) {
        const ref = node.ref;
        if (!newElementsCache.has(ref)) {
          newElementsCache.set(ref, currentUrl);
          node.isNew = true;
        }
      }
    }
    return elements;
  }
  function globToRegex(pattern) {
    let regex = globRegexCache.get(pattern);
    if (!regex) {
      const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
      regex = new RegExp(`^${escaped.replace(/\*/g, ".*")}$`);
      globRegexCache.set(pattern, regex);
    }
    return regex;
  }
  function matchAttributes(attrs, patterns) {
    const result2 = {};
    for (const pattern of patterns) if (pattern.includes("*")) {
      const regex = globToRegex(pattern);
      for (const key of Object.keys(attrs)) if (regex.test(key) && attrs[key].trim()) result2[key] = attrs[key].trim();
    } else {
      const value = attrs[pattern];
      if (value && value.trim()) result2[pattern] = value.trim();
    }
    return result2;
  }
  function flatTreeToString(flatTree, includeAttributes = [], keepSemanticTags = false) {
    const DEFAULT_INCLUDE_ATTRIBUTES = [
      "title",
      "type",
      "checked",
      "name",
      "role",
      "value",
      "placeholder",
      "data-date-format",
      "alt",
      "aria-label",
      "aria-expanded",
      "data-state",
      "aria-checked",
      "id",
      "for",
      "target",
      "aria-haspopup",
      "aria-controls",
      "aria-owns",
      "contenteditable"
    ];
    const includeAttrs = [...includeAttributes, ...DEFAULT_INCLUDE_ATTRIBUTES];
    const capTextLength = (text, maxLength) => {
      if (text.length > maxLength) return text.substring(0, maxLength) + "...";
      return text;
    };
    const buildTreeNode = (nodeId) => {
      const node = flatTree.map[nodeId];
      if (!node) return null;
      if (node.type === "TEXT_NODE") {
        const textNode = node;
        return {
          type: "text",
          text: textNode.text,
          isVisible: textNode.isVisible,
          parent: null,
          children: []
        };
      } else {
        const elementNode = node;
        const children = [];
        if (elementNode.children) for (const childId of elementNode.children) {
          const child = buildTreeNode(childId);
          if (child) {
            child.parent = null;
            children.push(child);
          }
        }
        return {
          type: "element",
          tagName: elementNode.tagName,
          attributes: elementNode.attributes ?? {},
          isVisible: elementNode.isVisible ?? false,
          isInteractive: elementNode.isInteractive ?? false,
          isTopElement: elementNode.isTopElement ?? false,
          isNew: elementNode.isNew ?? false,
          highlightIndex: elementNode.highlightIndex,
          parent: null,
          children,
          extra: elementNode.extra ?? {}
        };
      }
    };
    const setParentReferences = (node, parent = null) => {
      node.parent = parent;
      for (const child of node.children) setParentReferences(child, node);
    };
    const rootNode = buildTreeNode(flatTree.rootId);
    if (!rootNode) return "";
    setParentReferences(rootNode);
    const hasParentWithHighlightIndex = (node) => {
      let current = node.parent;
      while (current) {
        if (current.type === "element" && current.highlightIndex !== void 0) return true;
        current = current.parent;
      }
      return false;
    };
    const processNode = (node, depth, result3) => {
      let nextDepth = depth;
      const depthStr = "	".repeat(depth);
      if (node.type === "element") {
        const isSemantic = keepSemanticTags && node.tagName && SEMANTIC_TAGS.has(node.tagName);
        if (node.highlightIndex !== void 0) {
          nextDepth += 1;
          const text = getAllTextTillNextClickableElement(node);
          let attributesHtmlStr = "";
          if (includeAttrs.length > 0 && node.attributes) {
            const attributesToInclude = matchAttributes(node.attributes, includeAttrs);
            const keys = Object.keys(attributesToInclude);
            if (keys.length > 1) {
              const keysToRemove = /* @__PURE__ */ new Set();
              const seenValues = {};
              for (const key of keys) {
                const value = attributesToInclude[key];
                if (value.length > 5) {
                  if (value in seenValues) keysToRemove.add(key);
                  else seenValues[value] = key;
                }
              }
              for (const key of keysToRemove) delete attributesToInclude[key];
            }
            if (attributesToInclude.role === node.tagName) delete attributesToInclude.role;
            for (const attr of [
              "aria-label",
              "placeholder",
              "title"
            ]) if (attributesToInclude[attr] && attributesToInclude[attr].toLowerCase().trim() === text.toLowerCase().trim()) delete attributesToInclude[attr];
            if (Object.keys(attributesToInclude).length > 0) attributesHtmlStr = Object.entries(attributesToInclude).map(([key, value]) => `${key}=${capTextLength(value, 20)}`).join(" ");
          }
          let line = `${depthStr}${node.isNew ? `*[${node.highlightIndex}]` : `[${node.highlightIndex}]`}<${node.tagName ?? ""}`;
          if (attributesHtmlStr) line += ` ${attributesHtmlStr}`;
          if (node.extra) {
            if (node.extra.scrollable) {
              let scrollDataText = "";
              if (node.extra.scrollData?.left) scrollDataText += `left=${node.extra.scrollData.left}, `;
              if (node.extra.scrollData?.top) scrollDataText += `top=${node.extra.scrollData.top}, `;
              if (node.extra.scrollData?.right) scrollDataText += `right=${node.extra.scrollData.right}, `;
              if (node.extra.scrollData?.bottom) scrollDataText += `bottom=${node.extra.scrollData.bottom}`;
              line += ` data-scrollable="${scrollDataText}"`;
            }
          }
          if (text) {
            const trimmedText = text.trim();
            if (!attributesHtmlStr) line += " ";
            line += `>${trimmedText}`;
          } else if (!attributesHtmlStr) line += " ";
          line += " />";
          result3.push(line);
        }
        const emitSemantic = isSemantic && node.highlightIndex === void 0;
        const mark = emitSemantic ? result3.length : -1;
        if (emitSemantic) {
          result3.push(`${depthStr}<${node.tagName}>`);
          nextDepth += 1;
        }
        for (const child of node.children) processNode(child, nextDepth, result3);
        if (emitSemantic) {
          if (result3.length === mark + 1) result3.pop();
          else result3.push(`${depthStr}</${node.tagName}>`);
        }
      } else if (node.type === "text") {
        if (hasParentWithHighlightIndex(node)) return;
        if (node.parent && node.parent.type === "element" && node.parent.isVisible && node.parent.isTopElement) result3.push(`${depthStr}${node.text ?? ""}`);
      }
    };
    const result2 = [];
    processNode(rootNode, 0, result2);
    return result2.join("\n");
  }
  function getSelectorMap(flatTree) {
    const selectorMap = /* @__PURE__ */ new Map();
    const keys = Object.keys(flatTree.map);
    for (const key of keys) {
      const node = flatTree.map[key];
      if (node.isInteractive && typeof node.highlightIndex === "number") selectorMap.set(node.highlightIndex, node);
    }
    return selectorMap;
  }
  function getElementTextMap(simplifiedHTML) {
    const lines = simplifiedHTML.split("\n").map((line) => line.trim()).filter((line) => line.length > 0);
    const elementTextMap = /* @__PURE__ */ new Map();
    for (const line of lines) {
      const match = /^\[(\d+)\]<[^>]+>([^<]*)/.exec(line);
      if (match) {
        const index = parseInt(match[1], 10);
        elementTextMap.set(index, line);
      }
    }
    return elementTextMap;
  }
  function cleanUpHighlights() {
    const cleanupFunctions = window._highlightCleanupFunctions || [];
    for (const cleanup of cleanupFunctions) if (typeof cleanup === "function") cleanup();
    window._highlightCleanupFunctions = [];
  }
  function getPageInfo() {
    const viewport_width = window.innerWidth;
    const viewport_height = window.innerHeight;
    const page_width = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth || 0);
    const page_height = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight || 0);
    const scroll_x = window.scrollX || window.pageXOffset || document.documentElement.scrollLeft || 0;
    const scroll_y = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    const pixels_below = Math.max(0, page_height - (window.innerHeight + scroll_y));
    const pixels_right = Math.max(0, page_width - (window.innerWidth + scroll_x));
    return {
      viewport_width,
      viewport_height,
      page_width,
      page_height,
      scroll_x,
      scroll_y,
      pixels_above: scroll_y,
      pixels_below,
      pages_above: viewport_height > 0 ? scroll_y / viewport_height : 0,
      pages_below: viewport_height > 0 ? pixels_below / viewport_height : 0,
      total_pages: viewport_height > 0 ? page_height / viewport_height : 0,
      current_page_position: scroll_y / Math.max(1, page_height - viewport_height),
      pixels_left: scroll_x,
      pixels_right
    };
  }
  function patchReact(pageController) {
    const reactRootElements = document.querySelectorAll('[data-reactroot], [data-reactid], [data-react-checksum], #root, #app, [id^="root-"], [id^="app-"], #adex-wrapper, #adex-root');
    for (const element of reactRootElements) element.setAttribute("data-page-agent-not-interactive", "true");
  }
  var __defProp2, __exportAll, lastClickedElement, dom_tree_default, dom_exports, DEFAULT_VIEWPORT_EXPANSION, SEMANTIC_TAGS, newElementsCache, globRegexCache, getAllTextTillNextClickableElement, navigation, PageController;
  var init_page_controller = __esm({
    "../../../../../../opt/hostedapp/node/root/app_next_16/node_modules/@page-agent/page-controller/dist/lib/page-controller.js"() {
      __defProp2 = Object.defineProperty;
      __exportAll = (all, no_symbols) => {
        let target = {};
        for (var name in all) __defProp2(target, name, {
          get: all[name],
          enumerable: true
        });
        if (!no_symbols) __defProp2(target, Symbol.toStringTag, { value: "Module" });
        return target;
      };
      lastClickedElement = null;
      dom_tree_default = (args = {
        doHighlightElements: true,
        focusHighlightIndex: -1,
        viewportExpansion: 0,
        debugMode: false,
        /**
        * @edit
        */
        /** @type {Element[]} */
        interactiveBlacklist: [],
        /** @type {Element[]} */
        interactiveWhitelist: [],
        highlightOpacity: 0.1,
        highlightLabelOpacity: 0.5
      }) => {
        const { interactiveBlacklist, interactiveWhitelist, highlightOpacity, highlightLabelOpacity } = args;
        const { doHighlightElements, focusHighlightIndex, viewportExpansion, debugMode } = args;
        let highlightIndex = 0;
        const extraData = /* @__PURE__ */ new WeakMap();
        function addExtraData(element, data) {
          if (!element || element.nodeType !== Node.ELEMENT_NODE) return;
          extraData.set(element, {
            ...extraData.get(element),
            ...data
          });
        }
        const DOM_CACHE = {
          boundingRects: /* @__PURE__ */ new WeakMap(),
          clientRects: /* @__PURE__ */ new WeakMap(),
          computedStyles: /* @__PURE__ */ new WeakMap(),
          clearCache: () => {
            DOM_CACHE.boundingRects = /* @__PURE__ */ new WeakMap();
            DOM_CACHE.clientRects = /* @__PURE__ */ new WeakMap();
            DOM_CACHE.computedStyles = /* @__PURE__ */ new WeakMap();
          }
        };
        function getCachedBoundingRect(element) {
          if (!element) return null;
          if (DOM_CACHE.boundingRects.has(element)) return DOM_CACHE.boundingRects.get(element);
          const rect = element.getBoundingClientRect();
          if (rect) DOM_CACHE.boundingRects.set(element, rect);
          return rect;
        }
        function getCachedComputedStyle(element) {
          if (!element) return null;
          if (DOM_CACHE.computedStyles.has(element)) return DOM_CACHE.computedStyles.get(element);
          const style = window.getComputedStyle(element);
          if (style) DOM_CACHE.computedStyles.set(element, style);
          return style;
        }
        function getCachedClientRects(element) {
          if (!element) return null;
          if (DOM_CACHE.clientRects.has(element)) return DOM_CACHE.clientRects.get(element);
          const rects = element.getClientRects();
          if (rects) DOM_CACHE.clientRects.set(element, rects);
          return rects;
        }
        const DOM_HASH_MAP = {};
        const ID = { current: 0 };
        const HIGHLIGHT_CONTAINER_ID = "playwright-highlight-container";
        function highlightElement(element, index, parentIframe = null) {
          if (!element) return index;
          const overlays = [];
          let label = null;
          let labelWidth = 20;
          let labelHeight = 16;
          let cleanupFn = null;
          try {
            let container = document.getElementById(HIGHLIGHT_CONTAINER_ID);
            if (!container) {
              container = document.createElement("div");
              container.id = HIGHLIGHT_CONTAINER_ID;
              container.style.position = "fixed";
              container.style.pointerEvents = "none";
              container.style.top = "0";
              container.style.left = "0";
              container.style.width = "100%";
              container.style.height = "100%";
              container.style.zIndex = "2147483640";
              container.style.backgroundColor = "transparent";
              document.body.appendChild(container);
            }
            const rects = element.getClientRects();
            if (!rects || rects.length === 0) return index;
            const colors = [
              "#FF0000",
              "#00FF00",
              "#0000FF",
              "#FFA500",
              "#800080",
              "#008080",
              "#FF69B4",
              "#4B0082",
              "#FF4500",
              "#2E8B57",
              "#DC143C",
              "#4682B4"
            ];
            let baseColor = colors[index % colors.length];
            const backgroundColor = baseColor + Math.floor(highlightOpacity * 255).toString(16).padStart(2, "0");
            baseColor = baseColor + Math.floor(highlightLabelOpacity * 255).toString(16).padStart(2, "0");
            let iframeOffset = {
              x: 0,
              y: 0
            };
            if (parentIframe) {
              const iframeRect = parentIframe.getBoundingClientRect();
              iframeOffset.x = iframeRect.left;
              iframeOffset.y = iframeRect.top;
            }
            const fragment = document.createDocumentFragment();
            for (const rect of rects) {
              if (rect.width === 0 || rect.height === 0) continue;
              const overlay = document.createElement("div");
              overlay.style.position = "fixed";
              overlay.style.border = `2px solid ${baseColor}`;
              overlay.style.backgroundColor = backgroundColor;
              overlay.style.pointerEvents = "none";
              overlay.style.boxSizing = "border-box";
              const top = rect.top + iframeOffset.y;
              const left = rect.left + iframeOffset.x;
              overlay.style.top = `${top}px`;
              overlay.style.left = `${left}px`;
              overlay.style.width = `${rect.width}px`;
              overlay.style.height = `${rect.height}px`;
              fragment.appendChild(overlay);
              overlays.push({
                element: overlay,
                initialRect: rect
              });
            }
            const firstRect = rects[0];
            label = document.createElement("div");
            label.className = "playwright-highlight-label";
            label.style.position = "fixed";
            label.style.background = baseColor;
            label.style.color = "white";
            label.style.padding = "1px 4px";
            label.style.borderRadius = "4px";
            label.style.fontSize = `${Math.min(12, Math.max(8, firstRect.height / 2))}px`;
            label.textContent = index.toString();
            labelWidth = label.offsetWidth > 0 ? label.offsetWidth : labelWidth;
            labelHeight = label.offsetHeight > 0 ? label.offsetHeight : labelHeight;
            const firstRectTop = firstRect.top + iframeOffset.y;
            const firstRectLeft = firstRect.left + iframeOffset.x;
            let labelTop = firstRectTop + 2;
            let labelLeft = firstRectLeft + firstRect.width - labelWidth - 2;
            if (firstRect.width < labelWidth + 4 || firstRect.height < labelHeight + 4) {
              labelTop = firstRectTop - labelHeight - 2;
              labelLeft = firstRectLeft + firstRect.width - labelWidth;
              if (labelLeft < iframeOffset.x) labelLeft = firstRectLeft;
            }
            labelTop = Math.max(0, Math.min(labelTop, window.innerHeight - labelHeight));
            labelLeft = Math.max(0, Math.min(labelLeft, window.innerWidth - labelWidth));
            label.style.top = `${labelTop}px`;
            label.style.left = `${labelLeft}px`;
            fragment.appendChild(label);
            const updatePositions = () => {
              const newRects = element.getClientRects();
              let newIframeOffset = {
                x: 0,
                y: 0
              };
              if (parentIframe) {
                const iframeRect = parentIframe.getBoundingClientRect();
                newIframeOffset.x = iframeRect.left;
                newIframeOffset.y = iframeRect.top;
              }
              overlays.forEach((overlayData, i) => {
                if (i < newRects.length) {
                  const newRect = newRects[i];
                  const newTop = newRect.top + newIframeOffset.y;
                  const newLeft = newRect.left + newIframeOffset.x;
                  overlayData.element.style.top = `${newTop}px`;
                  overlayData.element.style.left = `${newLeft}px`;
                  overlayData.element.style.width = `${newRect.width}px`;
                  overlayData.element.style.height = `${newRect.height}px`;
                  overlayData.element.style.display = newRect.width === 0 || newRect.height === 0 ? "none" : "block";
                } else overlayData.element.style.display = "none";
              });
              if (newRects.length < overlays.length) for (let i = newRects.length; i < overlays.length; i++) overlays[i].element.style.display = "none";
              if (label && newRects.length > 0) {
                const firstNewRect = newRects[0];
                const firstNewRectTop = firstNewRect.top + newIframeOffset.y;
                const firstNewRectLeft = firstNewRect.left + newIframeOffset.x;
                let newLabelTop = firstNewRectTop + 2;
                let newLabelLeft = firstNewRectLeft + firstNewRect.width - labelWidth - 2;
                if (firstNewRect.width < labelWidth + 4 || firstNewRect.height < labelHeight + 4) {
                  newLabelTop = firstNewRectTop - labelHeight - 2;
                  newLabelLeft = firstNewRectLeft + firstNewRect.width - labelWidth;
                  if (newLabelLeft < newIframeOffset.x) newLabelLeft = firstNewRectLeft;
                }
                newLabelTop = Math.max(0, Math.min(newLabelTop, window.innerHeight - labelHeight));
                newLabelLeft = Math.max(0, Math.min(newLabelLeft, window.innerWidth - labelWidth));
                label.style.top = `${newLabelTop}px`;
                label.style.left = `${newLabelLeft}px`;
                label.style.display = "block";
              } else if (label) label.style.display = "none";
            };
            const throttleFunction = (func, delay) => {
              let lastCall = 0;
              return (...args2) => {
                const now = performance.now();
                if (now - lastCall < delay) return;
                lastCall = now;
                return func(...args2);
              };
            };
            const throttledUpdatePositions = throttleFunction(updatePositions, 16);
            window.addEventListener("scroll", throttledUpdatePositions, true);
            window.addEventListener("resize", throttledUpdatePositions);
            cleanupFn = () => {
              window.removeEventListener("scroll", throttledUpdatePositions, true);
              window.removeEventListener("resize", throttledUpdatePositions);
              overlays.forEach((overlay) => overlay.element.remove());
              if (label) label.remove();
            };
            container.appendChild(fragment);
            return index + 1;
          } finally {
            if (cleanupFn) (window._highlightCleanupFunctions = window._highlightCleanupFunctions || []).push(cleanupFn);
          }
        }
        function isScrollableElement(element) {
          if (!element || element.nodeType !== Node.ELEMENT_NODE) return null;
          const style = getCachedComputedStyle(element);
          if (!style) return null;
          const display = style.display;
          if (display === "inline" || display === "inline-block") return null;
          const overflowX = style.overflowX;
          const overflowY = style.overflowY;
          const hasScrollbarSignal = style.scrollbarWidth && style.scrollbarWidth !== "auto" || style.scrollbarGutter && style.scrollbarGutter !== "auto";
          const scrollableX = overflowX === "auto" || overflowX === "scroll";
          const scrollableY = overflowY === "auto" || overflowY === "scroll";
          if (!scrollableX && !scrollableY && !hasScrollbarSignal) return null;
          const scrollWidth = element.scrollWidth - element.clientWidth;
          const scrollHeight = element.scrollHeight - element.clientHeight;
          const threshold = 4;
          if (scrollWidth < threshold && scrollHeight < threshold) return null;
          if (!scrollableY && !hasScrollbarSignal && scrollWidth < threshold) return null;
          if (!scrollableX && !hasScrollbarSignal && scrollHeight < threshold) return null;
          const distanceToTop = element.scrollTop;
          const distanceToLeft = element.scrollLeft;
          const scrollData = {
            top: distanceToTop,
            right: element.scrollWidth - element.clientWidth - element.scrollLeft,
            bottom: element.scrollHeight - element.clientHeight - element.scrollTop,
            left: distanceToLeft
          };
          addExtraData(element, {
            scrollable: true,
            scrollData
          });
          return scrollData;
        }
        function isTextNodeVisible(textNode) {
          try {
            if (viewportExpansion === -1) {
              const parentElement2 = textNode.parentElement;
              if (!parentElement2) return false;
              try {
                return parentElement2.checkVisibility({
                  checkOpacity: true,
                  checkVisibilityCSS: true
                });
              } catch (e) {
                const style = window.getComputedStyle(parentElement2);
                return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
              }
            }
            const range = document.createRange();
            range.selectNodeContents(textNode);
            const rects = range.getClientRects();
            if (!rects || rects.length === 0) return false;
            let isAnyRectVisible = false;
            let isAnyRectInViewport = false;
            for (const rect of rects) if (rect.width > 0 && rect.height > 0) {
              isAnyRectVisible = true;
              if (!(rect.bottom < -viewportExpansion || rect.top > window.innerHeight + viewportExpansion || rect.right < -viewportExpansion || rect.left > window.innerWidth + viewportExpansion)) {
                isAnyRectInViewport = true;
                break;
              }
            }
            if (!isAnyRectVisible || !isAnyRectInViewport) return false;
            const parentElement = textNode.parentElement;
            if (!parentElement) return false;
            try {
              return parentElement.checkVisibility({
                checkOpacity: true,
                checkVisibilityCSS: true
              });
            } catch (e) {
              const style = window.getComputedStyle(parentElement);
              return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
            }
          } catch (e) {
            console.warn("Error checking text node visibility:", e);
            return false;
          }
        }
        function isElementAccepted(element) {
          if (!element || !element.tagName) return false;
          const alwaysAccept = /* @__PURE__ */ new Set([
            "body",
            "div",
            "main",
            "article",
            "section",
            "nav",
            "header",
            "footer"
          ]);
          const tagName = element.tagName.toLowerCase();
          if (alwaysAccept.has(tagName)) return true;
          return !(/* @__PURE__ */ new Set([
            "svg",
            "script",
            "style",
            "link",
            "meta",
            "noscript",
            "template"
          ])).has(tagName);
        }
        function isElementVisible(element) {
          const style = getCachedComputedStyle(element);
          return element.offsetWidth > 0 && element.offsetHeight > 0 && style?.visibility !== "hidden" && style?.display !== "none";
        }
        function isInteractiveElement(element) {
          if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;
          if (interactiveBlacklist.includes(element)) return false;
          if (interactiveWhitelist.includes(element)) return true;
          const tagName = element.tagName.toLowerCase();
          const style = getCachedComputedStyle(element);
          const interactiveCursors = /* @__PURE__ */ new Set([
            "pointer",
            "move",
            "text",
            "grab",
            "grabbing",
            "cell",
            "copy",
            "alias",
            "all-scroll",
            "col-resize",
            "context-menu",
            "crosshair",
            "e-resize",
            "ew-resize",
            "help",
            "n-resize",
            "ne-resize",
            "nesw-resize",
            "ns-resize",
            "nw-resize",
            "nwse-resize",
            "row-resize",
            "s-resize",
            "se-resize",
            "sw-resize",
            "vertical-text",
            "w-resize",
            "zoom-in",
            "zoom-out"
          ]);
          const nonInteractiveCursors = /* @__PURE__ */ new Set([
            "not-allowed",
            "no-drop",
            "wait",
            "progress",
            "initial",
            "inherit"
          ]);
          function doesElementHaveInteractivePointer(element2) {
            if (element2.tagName.toLowerCase() === "html") return false;
            if (style?.cursor && interactiveCursors.has(style.cursor)) return true;
            return false;
          }
          if (doesElementHaveInteractivePointer(element)) return true;
          const interactiveElements = /* @__PURE__ */ new Set([
            "a",
            "button",
            "input",
            "select",
            "textarea",
            "details",
            "summary",
            "label",
            "option",
            "optgroup",
            "fieldset",
            "legend"
          ]);
          const explicitDisableTags = /* @__PURE__ */ new Set(["disabled", "readonly"]);
          if (interactiveElements.has(tagName)) {
            if (style?.cursor && nonInteractiveCursors.has(style.cursor)) return false;
            for (const disableTag of explicitDisableTags) if (element.hasAttribute(disableTag) || element.getAttribute(disableTag) === "true" || element.getAttribute(disableTag) === "") return false;
            if (element.disabled) return false;
            if (element.readOnly) return false;
            if (element.inert) return false;
            return true;
          }
          const role = element.getAttribute("role");
          const ariaRole = element.getAttribute("aria-role");
          if (element.getAttribute("contenteditable") === "true" || element.isContentEditable) return true;
          if (element.classList && (element.classList.contains("button") || element.classList.contains("dropdown-toggle") || element.getAttribute("data-index") || element.getAttribute("data-toggle") === "dropdown" || element.getAttribute("aria-haspopup") === "true")) return true;
          const interactiveRoles = /* @__PURE__ */ new Set([
            "button",
            "menu",
            "menubar",
            "menuitem",
            "menuitemradio",
            "menuitemcheckbox",
            "radio",
            "checkbox",
            "tab",
            "switch",
            "slider",
            "spinbutton",
            "combobox",
            "searchbox",
            "textbox",
            "listbox",
            "option",
            "scrollbar"
          ]);
          if (interactiveElements.has(tagName) || role && interactiveRoles.has(role) || ariaRole && interactiveRoles.has(ariaRole)) return true;
          try {
            if (typeof getEventListeners === "function") {
              const listeners = getEventListeners(element);
              for (const eventType of [
                "click",
                "mousedown",
                "mouseup",
                "dblclick"
              ]) if (listeners[eventType] && listeners[eventType].length > 0) return true;
            }
            const getEventListenersForNode = element?.ownerDocument?.defaultView?.getEventListenersForNode || window.getEventListenersForNode;
            if (typeof getEventListenersForNode === "function") {
              const listeners = getEventListenersForNode(element);
              for (const eventType of [
                "click",
                "mousedown",
                "mouseup",
                "keydown",
                "keyup",
                "submit",
                "change",
                "input",
                "focus",
                "blur"
              ]) for (const listener of listeners) if (listener.type === eventType) return true;
            }
            for (const attr of [
              "onclick",
              "onmousedown",
              "onmouseup",
              "ondblclick"
            ]) if (element.hasAttribute(attr) || typeof element[attr] === "function") return true;
          } catch (e) {
          }
          if (isScrollableElement(element)) return true;
          return false;
        }
        function isTopElement(element) {
          if (viewportExpansion === -1) return true;
          const rects = getCachedClientRects(element);
          if (!rects || rects.length === 0) return false;
          let isAnyRectInViewport = false;
          for (const rect2 of rects) if (rect2.width > 0 && rect2.height > 0 && !(rect2.bottom < -viewportExpansion || rect2.top > window.innerHeight + viewportExpansion || rect2.right < -viewportExpansion || rect2.left > window.innerWidth + viewportExpansion)) {
            isAnyRectInViewport = true;
            break;
          }
          if (!isAnyRectInViewport) return false;
          if (element.ownerDocument !== window.document) return true;
          let rect = Array.from(rects).find((r) => r.width > 0 && r.height > 0);
          if (!rect) return false;
          const shadowRoot = element.getRootNode();
          if (shadowRoot instanceof ShadowRoot) {
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;
            try {
              const topEl = shadowRoot.elementFromPoint(centerX, centerY);
              if (!topEl) return false;
              let current = topEl;
              while (current && current !== shadowRoot) {
                if (current === element) return true;
                current = current.parentElement;
              }
              return false;
            } catch (e) {
              return true;
            }
          }
          const margin = 5;
          return [
            {
              x: rect.left + rect.width / 2,
              y: rect.top + rect.height / 2
            },
            {
              x: rect.left + margin,
              y: rect.top + margin
            },
            {
              x: rect.right - margin,
              y: rect.bottom - margin
            }
          ].some(({ x, y }) => {
            try {
              const topEl = document.elementFromPoint(x, y);
              if (!topEl) return false;
              let current = topEl;
              while (current && current !== document.documentElement) {
                if (current === element) return true;
                current = current.parentElement;
              }
              return false;
            } catch (e) {
              return true;
            }
          });
        }
        function isInExpandedViewport(element, viewportExpansion2) {
          if (viewportExpansion2 === -1) return true;
          const rects = element.getClientRects();
          if (!rects || rects.length === 0) {
            const boundingRect = getCachedBoundingRect(element);
            if (!boundingRect || boundingRect.width === 0 || boundingRect.height === 0) return false;
            return !(boundingRect.bottom < -viewportExpansion2 || boundingRect.top > window.innerHeight + viewportExpansion2 || boundingRect.right < -viewportExpansion2 || boundingRect.left > window.innerWidth + viewportExpansion2);
          }
          for (const rect of rects) {
            if (rect.width === 0 || rect.height === 0) continue;
            if (!(rect.bottom < -viewportExpansion2 || rect.top > window.innerHeight + viewportExpansion2 || rect.right < -viewportExpansion2 || rect.left > window.innerWidth + viewportExpansion2)) return true;
          }
          return false;
        }
        const INTERACTIVE_ARIA_ATTRS = [
          "aria-expanded",
          "aria-checked",
          "aria-selected",
          "aria-pressed",
          "aria-haspopup",
          "aria-controls",
          "aria-owns",
          "aria-activedescendant",
          "aria-valuenow",
          "aria-valuetext",
          "aria-valuemax",
          "aria-valuemin",
          "aria-autocomplete"
        ];
        function hasInteractiveAria(el) {
          for (let i = 0; i < INTERACTIVE_ARIA_ATTRS.length; i++) if (el.hasAttribute(INTERACTIVE_ARIA_ATTRS[i])) return true;
          return false;
        }
        function isInteractiveCandidate(element) {
          if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;
          const tagName = element.tagName.toLowerCase();
          if ((/* @__PURE__ */ new Set([
            "a",
            "button",
            "input",
            "select",
            "textarea",
            "details",
            "summary",
            "label"
          ])).has(tagName)) return true;
          return element.hasAttribute("onclick") || element.hasAttribute("role") || element.hasAttribute("tabindex") || hasInteractiveAria(element) || element.hasAttribute("data-action") || element.getAttribute("contenteditable") === "true";
        }
        const DISTINCT_INTERACTIVE_TAGS = /* @__PURE__ */ new Set([
          "a",
          "button",
          "input",
          "select",
          "textarea",
          "summary",
          "details",
          "label",
          "option",
          "li"
        ]);
        const DISTINCT_INTERACTIVE_ROLES = /* @__PURE__ */ new Set([
          "button",
          "link",
          "menuitem",
          "menuitemradio",
          "menuitemcheckbox",
          "radio",
          "checkbox",
          "tab",
          "switch",
          "slider",
          "spinbutton",
          "combobox",
          "searchbox",
          "textbox",
          "listbox",
          "listitem",
          "treeitem",
          "row",
          "option",
          "scrollbar"
        ]);
        function isHeuristicallyInteractive(element) {
          if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;
          if (!isElementVisible(element)) return false;
          const hasInteractiveAttributes = element.hasAttribute("role") || element.hasAttribute("tabindex") || element.hasAttribute("onclick") || typeof element.onclick === "function";
          const hasInteractiveClass = /\b(btn|clickable|menu|item|entry|link)\b/i.test(element.className || "");
          const isInKnownContainer = Boolean(element.closest('button,a,[role="button"],.menu,.dropdown,.list,.toolbar'));
          const hasVisibleChildren = [...element.children].some(isElementVisible);
          const isParentBody = element.parentElement && element.parentElement.isSameNode(document.body);
          return (isInteractiveElement(element) || hasInteractiveAttributes || hasInteractiveClass) && hasVisibleChildren && isInKnownContainer && !isParentBody;
        }
        function isElementDistinctInteraction(element) {
          if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;
          const tagName = element.tagName.toLowerCase();
          const role = element.getAttribute("role");
          if (tagName === "iframe") return true;
          if (DISTINCT_INTERACTIVE_TAGS.has(tagName)) return true;
          if (role && DISTINCT_INTERACTIVE_ROLES.has(role)) return true;
          if (element.isContentEditable || element.getAttribute("contenteditable") === "true") return true;
          if (element.hasAttribute("data-testid") || element.hasAttribute("data-cy") || element.hasAttribute("data-test")) return true;
          if (element.hasAttribute("onclick") || typeof element.onclick === "function") return true;
          if (hasInteractiveAria(element)) return true;
          try {
            const getEventListenersForNode = element?.ownerDocument?.defaultView?.getEventListenersForNode || window.getEventListenersForNode;
            if (typeof getEventListenersForNode === "function") {
              const listeners = getEventListenersForNode(element);
              for (const eventType of [
                "click",
                "mousedown",
                "mouseup",
                "keydown",
                "keyup",
                "submit",
                "change",
                "input",
                "focus",
                "blur"
              ]) for (const listener of listeners) if (listener.type === eventType) return true;
            }
            if ([
              "onmousedown",
              "onmouseup",
              "onkeydown",
              "onkeyup",
              "onsubmit",
              "onchange",
              "oninput",
              "onfocus",
              "onblur"
            ].some((attr) => element.hasAttribute(attr))) return true;
          } catch (e) {
          }
          if (isHeuristicallyInteractive(element)) return true;
          if (extraData.get(element)?.scrollable) return true;
          return false;
        }
        function handleHighlighting(nodeData, node, parentIframe, isParentHighlighted) {
          if (!nodeData.isInteractive) return false;
          let shouldHighlight = false;
          if (!isParentHighlighted) shouldHighlight = true;
          else if (isElementDistinctInteraction(node)) shouldHighlight = true;
          else shouldHighlight = false;
          if (shouldHighlight) {
            nodeData.isInViewport = isInExpandedViewport(node, viewportExpansion);
            if (nodeData.isInViewport || viewportExpansion === -1) {
              nodeData.highlightIndex = highlightIndex++;
              if (doHighlightElements) {
                if (focusHighlightIndex >= 0) {
                  if (focusHighlightIndex === nodeData.highlightIndex) highlightElement(node, nodeData.highlightIndex, parentIframe);
                } else highlightElement(node, nodeData.highlightIndex, parentIframe);
                return true;
              }
            }
          }
          return false;
        }
        function buildDomTree(node, parentIframe = null, isParentHighlighted = false) {
          if (!node || node.id === HIGHLIGHT_CONTAINER_ID || node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.TEXT_NODE) return null;
          if (!node || node.id === HIGHLIGHT_CONTAINER_ID) return null;
          if (node.dataset?.browserUseIgnore === "true" || node.dataset?.pageAgentIgnore === "true") return null;
          if (node.getAttribute && node.getAttribute("aria-hidden") === "true") return null;
          if (node === document.body) {
            const nodeData2 = {
              tagName: "body",
              attributes: {},
              xpath: "/body",
              children: []
            };
            for (const child of node.childNodes) {
              const domElement = buildDomTree(child, parentIframe, false);
              if (domElement) nodeData2.children.push(domElement);
            }
            const id2 = `${ID.current++}`;
            DOM_HASH_MAP[id2] = nodeData2;
            return id2;
          }
          if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.TEXT_NODE) return null;
          if (node.nodeType === Node.TEXT_NODE) {
            const textContent = node.textContent?.trim();
            if (!textContent) return null;
            const parentElement = node.parentElement;
            if (!parentElement || parentElement.tagName.toLowerCase() === "script") return null;
            const id2 = `${ID.current++}`;
            DOM_HASH_MAP[id2] = {
              type: "TEXT_NODE",
              text: textContent,
              isVisible: isTextNodeVisible(node)
            };
            return id2;
          }
          if (node.nodeType === Node.ELEMENT_NODE && !isElementAccepted(node)) return null;
          if (viewportExpansion !== -1 && !node.shadowRoot) {
            const rect = getCachedBoundingRect(node);
            const style = getCachedComputedStyle(node);
            const isFixedOrSticky = style && (style.position === "fixed" || style.position === "sticky");
            const hasSize = node.offsetWidth > 0 || node.offsetHeight > 0;
            if (!rect || !isFixedOrSticky && !hasSize && (rect.bottom < -viewportExpansion || rect.top > window.innerHeight + viewportExpansion || rect.right < -viewportExpansion || rect.left > window.innerWidth + viewportExpansion)) return null;
          }
          const nodeData = {
            tagName: node.tagName.toLowerCase(),
            attributes: {},
            /**
            * @edit no need for xpath
            */
            children: []
          };
          if (isInteractiveCandidate(node) || node.tagName.toLowerCase() === "iframe" || node.tagName.toLowerCase() === "body") {
            const attributeNames = node.getAttributeNames?.() || [];
            for (const name of attributeNames) {
              const value = node.getAttribute(name);
              nodeData.attributes[name] = value;
            }
            if (node.tagName.toLowerCase() === "input" && (node.type === "checkbox" || node.type === "radio")) nodeData.attributes.checked = node.checked ? "true" : "false";
          }
          let nodeWasHighlighted = false;
          if (node.nodeType === Node.ELEMENT_NODE) {
            nodeData.isVisible = isElementVisible(node);
            if (nodeData.isVisible) {
              nodeData.isTopElement = isTopElement(node);
              const role = node.getAttribute("role");
              const isMenuContainer = role === "menu" || role === "menubar" || role === "listbox";
              if (nodeData.isTopElement || isMenuContainer) {
                nodeData.isInteractive = isInteractiveElement(node);
                nodeWasHighlighted = handleHighlighting(nodeData, node, parentIframe, isParentHighlighted);
                nodeData.ref = node;
                if (nodeData.isInteractive && Object.keys(nodeData.attributes).length === 0) {
                  const attributeNames = node.getAttributeNames?.() || [];
                  for (const name of attributeNames) {
                    const value = node.getAttribute(name);
                    nodeData.attributes[name] = value;
                  }
                }
              }
            }
          }
          if (node.tagName) {
            const tagName = node.tagName.toLowerCase();
            if (tagName === "iframe") try {
              const iframeDoc = node.contentDocument || node.contentWindow?.document;
              if (iframeDoc) for (const child of iframeDoc.childNodes) {
                const domElement = buildDomTree(child, node, false);
                if (domElement) nodeData.children.push(domElement);
              }
            } catch (e) {
              console.warn("Unable to access iframe:", e);
            }
            else if (node.isContentEditable || node.getAttribute("contenteditable") === "true" || node.id === "tinymce" || node.classList.contains("mce-content-body") || tagName === "body" && node.getAttribute("data-id")?.startsWith("mce_")) for (const child of node.childNodes) {
              const domElement = buildDomTree(child, parentIframe, nodeWasHighlighted);
              if (domElement) nodeData.children.push(domElement);
            }
            else {
              if (node.shadowRoot) {
                nodeData.shadowRoot = true;
                for (const child of node.shadowRoot.childNodes) {
                  const domElement = buildDomTree(child, parentIframe, nodeWasHighlighted);
                  if (domElement) nodeData.children.push(domElement);
                }
              }
              for (const child of node.childNodes) {
                const domElement = buildDomTree(child, parentIframe, nodeWasHighlighted || isParentHighlighted);
                if (domElement) nodeData.children.push(domElement);
              }
            }
          }
          if (nodeData.tagName === "a" && nodeData.children.length === 0 && !nodeData.attributes.href) {
            const rect = getCachedBoundingRect(node);
            if (!(rect && rect.width > 0 && rect.height > 0 || node.offsetWidth > 0 || node.offsetHeight > 0)) return null;
          }
          nodeData.extra = extraData.get(node) || null;
          const id = `${ID.current++}`;
          DOM_HASH_MAP[id] = nodeData;
          return id;
        }
        const rootId = buildDomTree(document.body);
        DOM_CACHE.clearCache();
        return {
          rootId,
          map: DOM_HASH_MAP
        };
      };
      dom_exports = /* @__PURE__ */ __exportAll({
        cleanUpHighlights: () => cleanUpHighlights,
        flatTreeToString: () => flatTreeToString,
        getAllTextTillNextClickableElement: () => getAllTextTillNextClickableElement,
        getElementTextMap: () => getElementTextMap,
        getFlatTree: () => getFlatTree,
        getSelectorMap: () => getSelectorMap,
        resolveViewportExpansion: () => resolveViewportExpansion
      });
      DEFAULT_VIEWPORT_EXPANSION = -1;
      SEMANTIC_TAGS = /* @__PURE__ */ new Set([
        "nav",
        "menu",
        "header",
        "footer",
        "aside",
        "dialog"
      ]);
      newElementsCache = /* @__PURE__ */ new WeakMap();
      globRegexCache = /* @__PURE__ */ new Map();
      getAllTextTillNextClickableElement = (node, maxDepth = -1) => {
        const textParts = [];
        const collectText = (currentNode, currentDepth) => {
          if (maxDepth !== -1 && currentDepth > maxDepth) return;
          if (currentNode.type === "element" && currentNode !== node && currentNode.highlightIndex !== void 0) return;
          if (currentNode.type === "text" && currentNode.text) textParts.push(currentNode.text);
          else if (currentNode.type === "element") for (const child of currentNode.children) collectText(child, currentDepth + 1);
        };
        collectText(node, 0);
        return textParts.join("\n").trim();
      };
      window.addEventListener("popstate", () => {
        cleanUpHighlights();
      });
      window.addEventListener("hashchange", () => {
        cleanUpHighlights();
      });
      window.addEventListener("beforeunload", () => {
        cleanUpHighlights();
      });
      navigation = window.navigation;
      if (navigation && typeof navigation.addEventListener === "function") navigation.addEventListener("navigate", () => {
        cleanUpHighlights();
      });
      else {
        let currentUrl = window.location.href;
        setInterval(() => {
          if (window.location.href !== currentUrl) {
            currentUrl = window.location.href;
            cleanUpHighlights();
          }
        }, 500);
      }
      PageController = class extends EventTarget {
        config;
        /** Corresponds to eval_page in browser-use */
        flatTree = null;
        /**
        * All highlighted index-mapped interactive elements
        * Corresponds to DOMState.selector_map in browser-use
        */
        selectorMap = /* @__PURE__ */ new Map();
        /** Index -> element text description mapping */
        elementTextMap = /* @__PURE__ */ new Map();
        /**
        * Simplified HTML for LLM consumption.
        * Corresponds to clickable_elements_to_string in browser-use
        */
        simplifiedHTML = "<EMPTY>";
        /** last time the tree was updated */
        lastTimeUpdate = 0;
        /** Whether the tree has been indexed at least once */
        isIndexed = false;
        /** Visual mask overlay for blocking user interaction during automation */
        mask = null;
        maskReady = null;
        constructor(config2 = {}) {
          super();
          this.config = config2;
          patchReact(this);
          if (config2.enableMask) this.initMask();
        }
        /**
        * Initialize mask asynchronously (dynamic import to avoid CSS loading in Node)
        */
        initMask() {
          if (this.maskReady !== null) return;
          this.maskReady = (async () => {
            const { SimulatorMask: SimulatorMask2 } = await Promise.resolve().then(() => (init_SimulatorMask_Dq2GJqJc(), SimulatorMask_Dq2GJqJc_exports));
            this.mask = new SimulatorMask2();
          })();
        }
        /**
        * Get current page URL
        */
        async getCurrentUrl() {
          return window.location.href;
        }
        /**
        * Get last tree update timestamp
        */
        async getLastUpdateTime() {
          return this.lastTimeUpdate;
        }
        /**
        * Get structured browser state for LLM consumption.
        * Automatically calls updateTree() to refresh the DOM state.
        */
        async getBrowserState() {
          const url2 = window.location.href;
          const title = document.title;
          const pi = getPageInfo();
          const viewportExpansion = resolveViewportExpansion(this.config.viewportExpansion);
          await this.updateTree();
          const content = this.simplifiedHTML;
          return {
            url: url2,
            title,
            header: `${`Current Page: [${title}](${url2})`}
${`Page info: ${pi.viewport_width}x${pi.viewport_height}px viewport, ${pi.page_width}x${pi.page_height}px total page size, ${pi.pages_above.toFixed(1)} pages above, ${pi.pages_below.toFixed(1)} pages below, ${pi.total_pages.toFixed(1)} total pages, at ${(pi.current_page_position * 100).toFixed(0)}% of page`}

${viewportExpansion === -1 ? "Interactive elements from top layer of the current page (full page):" : "Interactive elements from top layer of the current page inside the viewport:"}

${pi.pixels_above > 4 && viewportExpansion !== -1 ? `... ${pi.pixels_above} pixels above (${pi.pages_above.toFixed(1)} pages) - scroll to see more ...` : "[Start of page]"}`,
            content,
            footer: pi.pixels_below > 4 && viewportExpansion !== -1 ? `... ${pi.pixels_below} pixels below (${pi.pages_below.toFixed(1)} pages) - scroll to see more ...` : "[End of page]"
          };
        }
        /**
        * Update DOM tree, returns simplified HTML for LLM.
        * This is the main method to refresh the page state.
        * Automatically bypasses mask during DOM extraction if enabled.
        */
        async updateTree() {
          this.dispatchEvent(new Event("beforeUpdate"));
          this.lastTimeUpdate = Date.now();
          if (this.mask) this.mask.wrapper.style.pointerEvents = "none";
          cleanUpHighlights();
          const blacklist = [...this.config.interactiveBlacklist || [], ...Array.from(document.querySelectorAll("[data-page-agent-not-interactive]"))];
          this.flatTree = getFlatTree({
            ...this.config,
            interactiveBlacklist: blacklist
          });
          this.simplifiedHTML = flatTreeToString(this.flatTree, this.config.includeAttributes, this.config.keepSemanticTags);
          this.selectorMap.clear();
          this.selectorMap = getSelectorMap(this.flatTree);
          this.elementTextMap.clear();
          this.elementTextMap = getElementTextMap(this.simplifiedHTML);
          this.isIndexed = true;
          if (this.mask) this.mask.wrapper.style.pointerEvents = "auto";
          this.dispatchEvent(new Event("afterUpdate"));
          return this.simplifiedHTML;
        }
        /**
        * Clean up all element highlights
        */
        async cleanUpHighlights() {
          console.log("[PageController] cleanUpHighlights");
          cleanUpHighlights();
        }
        /**
        * Ensure the tree has been indexed before any index-based operation.
        * Throws if updateTree() hasn't been called yet.
        */
        assertIndexed() {
          if (!this.isIndexed) throw new Error("DOM tree not indexed yet. Can not perform actions on elements.");
        }
        /**
        * Click element by index
        */
        async clickElement(index) {
          try {
            this.assertIndexed();
            const element = getElementByIndex(this.selectorMap, index);
            const elemText = this.elementTextMap.get(index);
            await clickElement(element);
            if (isAnchorElement(element) && element.target === "_blank") return {
              success: true,
              message: `\u2705 Clicked element (${elemText ?? index}). \u26A0\uFE0F Link opened in a new tab.`
            };
            return {
              success: true,
              message: `\u2705 Clicked element (${elemText ?? index}).`
            };
          } catch (error40) {
            return {
              success: false,
              message: `\u274C Failed to click element: ${error40}`
            };
          }
        }
        /**
        * Input text into element by index
        */
        async inputText(index, text) {
          try {
            this.assertIndexed();
            const element = getElementByIndex(this.selectorMap, index);
            const elemText = this.elementTextMap.get(index);
            await inputTextElement(element, text);
            return {
              success: true,
              message: `\u2705 Input text (${text}) into element (${elemText ?? index}).`
            };
          } catch (error40) {
            return {
              success: false,
              message: `\u274C Failed to input text: ${error40}`
            };
          }
        }
        /**
        * Select dropdown option by index and option text
        */
        async selectOption(index, optionText) {
          try {
            this.assertIndexed();
            const element = getElementByIndex(this.selectorMap, index);
            const elemText = this.elementTextMap.get(index);
            await selectOptionElement(element, optionText);
            return {
              success: true,
              message: `\u2705 Selected option (${optionText}) in element (${elemText ?? index}).`
            };
          } catch (error40) {
            return {
              success: false,
              message: `\u274C Failed to select option: ${error40}`
            };
          }
        }
        /**
        * Scroll vertically
        */
        async scroll(options) {
          try {
            const { down, numPages, pixels, index } = options;
            this.assertIndexed();
            return {
              success: true,
              message: await scrollVertically((pixels ?? numPages * window.innerHeight) * (down ? 1 : -1), index !== void 0 ? getElementByIndex(this.selectorMap, index) : null)
            };
          } catch (error40) {
            return {
              success: false,
              message: `\u274C Failed to scroll: ${error40}`
            };
          }
        }
        /**
        * Scroll horizontally
        */
        async scrollHorizontally(options) {
          try {
            const { right, pixels, index } = options;
            this.assertIndexed();
            return {
              success: true,
              message: await scrollHorizontally(pixels * (right ? 1 : -1), index !== void 0 ? getElementByIndex(this.selectorMap, index) : null)
            };
          } catch (error40) {
            return {
              success: false,
              message: `\u274C Failed to scroll horizontally: ${error40}`
            };
          }
        }
        /**
        * Execute arbitrary JavaScript on the page.
        * The optional `signal` is exposed to the script scope so cooperative code
        * can abort promptly when the task is stopped.
        */
        async executeJavascript(script, signal) {
          try {
            const asyncFunction = eval(`(async (signal) => { ${script} })`);
            const result = await asyncFunction(signal);
            return {
              success: true,
              message: `\u2705 Executed JavaScript. Result: ${result}`
            };
          } catch (error40) {
            return {
              success: false,
              message: `\u274C Error executing JavaScript: ${error40}`
            };
          }
        }
        /**
        * Show the visual mask overlay.
        * Only works after mask is setup.
        */
        async showMask() {
          await this.maskReady;
          this.mask?.show();
        }
        /**
        * Hide the visual mask overlay.
        * Only works after mask is setup.
        */
        async hideMask() {
          await this.maskReady;
          this.mask?.hide();
        }
        /**
        * Dispose and clean up resources
        */
        dispose() {
          cleanUpHighlights();
          this.flatTree = null;
          this.selectorMap.clear();
          this.elementTextMap.clear();
          this.simplifiedHTML = "<EMPTY>";
          this.isIndexed = false;
          this.mask?.dispose();
          this.mask = null;
        }
      };
    }
  });

  // lib/browser-vision/runtime.ts
  init_page_agent_core();
  init_v4();

  // lib/browser-vision/policy.ts
  var VISION_POLICY = {
    maxScreenshots: 2,
    maxImageBytes: 9e5,
    maxRequestBytes: 13e5,
    maxDimension: 800,
    maxCapturePixels: 6e6,
    captureTimeoutMs: 15e3,
    taskTtlMs: 15 * 6e4,
    // Keep credential/payment/admin boundaries; normal member screens have no agent-only ban.
    protectedRoots: ["/checkout", "/mail-credits", "/card-orders", "/auth", "/copilot/connect", "/fulfillment", "/admin"],
    allowedPaths: ["/website-builder", "/dashboard", "/workspace", "/analytics", "/practice-websites", "/how-it-works", "/directory-listings", "/referral-network", "/tools", "/practice-info", "/settings", "/onboarding", "/inbox", "/referrals", "/reviews", "/listings", "/academy", "/academy-onboarding", "/bio-generator", "/community-groups", "/content-calendar", "/content-studio", "/content", "/follow-up-sequences", "/get-found-on-google", "/grow", "/growth-advisor", "/growth-guide", "/guides", "/launch", "/lead-attribution", "/learning", "/market-intelligence", "/practice-brand-kit", "/psych-today", "/social-content", "/templates"]
  };
  var SENSITIVE_SELECTOR = '[data-sensitive], [data-agent-private], [data-concierge-widget], [data-browser-console], [data-page-agent-ignore], iframe, object, embed, input[type="password"], input[type="hidden"], input[type="email"], input[type="tel"], input[autocomplete*="cc-"], input[autocomplete*="password"], input[autocomplete="one-time-code"], [name*="ssn" i], [name*="patient" i], [name*="token" i], [name*="secret" i], [name*="diagnos" i], [data-private], [role="dialog"], [role="menu"]';
  function normalizeAppPath(raw) {
    const path = raw.replace(/\/$/, "") || "/";
    return path === "/website" ? "/website-builder" : path;
  }
  function allowedPage(raw) {
    if (!/^\/[A-Za-z0-9_/-]*$/.test(raw) || raw.includes("//")) return false;
    const path = normalizeAppPath(raw);
    if (VISION_POLICY.protectedRoots.some((p) => path === p || path.startsWith(p + "/"))) return false;
    return VISION_POLICY.allowedPaths.some((p) => path === p || path.startsWith(p + "/"));
  }
  function redact(text) {
    return text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]").replace(/\b(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/g, "[phone]").replace(/\b\d{3}-\d{2}-\d{4}\b/g, "[private]").replace(/\b(?:\d[ -]?){13,19}\b/g, "[private]");
  }
  function hasSensitiveRequest(text) {
    return /\b(patient|diagnosis|diagnoses|medical record|date of birth|password|secret|api key|credit card|social security)\b/i.test(text) || redact(text) !== text;
  }

  // lib/browser-vision/skill.ts
  var browserVisionSkill = {
    id: "universal-browser-vision",
    tools: ["look_at_screen", "verify_action"],
    maxScreenshots: VISION_POLICY.maxScreenshots,
    instructions: `Use DOM element indexes for ordinary reading, clicking, typing and scrolling. When an image, chart, layout or visual error cannot be understood from DOM text, call look_at_screen with question, reason, scope (viewport, full_page or element), and selector for an element. Screenshots are optional, never automatic at every step. At most ${VISION_POLICY.maxScreenshots} screenshots per task; reserve one for verification when needed. Describe visible evidence and uncertainty; do not infer hidden data. Map visual targets back to real DOM indexes; never invent an index or use arbitrary coordinates. After an important action call verify_action with an observable expectation (visible selector, exact text/value or expanded state). A model description or successful click is NOT proof of the intended outcome. Normal signed-in member screens are accessible under the member's account permissions. Authentication/payment/administrator routes and data-sensitive elements remain excluded. Do not claim ordinary member screens are protected or suggest an isolated browser as a workaround. Never try another capture method after a policy denial. Stop on authentication, payment, patient data, external navigation, sending, publishing or deleting. Ask the member to do these themselves.`
  };

  // lib/browser-vision/visionTool.ts
  init_page_agent_core();

  // lib/api-response.ts
  async function readApiResponse(response) {
    const interrupted = "The connection ended before the agent returned a result. Reopen the conversation to check its status before trying again.";
    const decode = (text) => {
      if (!text.trim()) throw new Error(`The server returned an empty response (HTTP ${response.status}). Please try again.`);
      try {
        return JSON.parse(text);
      } catch {
        throw new Error("The server returned an incomplete or unreadable response. Please try again.");
      }
    };
    const unwrap = (data, status) => {
      if (status === 401 || response.redirected) throw new Error("Your session has expired. Please sign in again, then reopen the conversation.");
      if (status < 200 || status >= 300 || data?.error) {
        const message = typeof data?.error === "string" ? data.error : data?.error?.message;
        throw new Error(message || `The request could not finish (HTTP ${status}). Please try again.`);
      }
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("The server returned an invalid response. Please try again.");
      return data;
    };
    if (response.status === 401 || response.redirected) return unwrap(null, 401);
    if (!response.headers.get("content-type")?.includes("text/event-stream")) return unwrap(decode(await response.text()), response.status);
    if (!response.ok) return unwrap(null, response.status);
    const reader = response.body?.getReader();
    if (!reader) throw new Error(interrupted);
    const decoder = new TextDecoder();
    let pending = "";
    try {
      while (true) {
        const { value, done } = await reader.read();
        pending += decoder.decode(value, { stream: !done });
        let newline;
        while ((newline = pending.indexOf("\n")) >= 0) {
          const line = pending.slice(0, newline).trimEnd();
          pending = pending.slice(newline + 1);
          if (!line.startsWith("data:")) continue;
          const event = decode(line.slice(5));
          if (event.type === "result") return unwrap(event.data, event.status);
        }
        if (done) throw new Error(interrupted);
      }
    } finally {
      await reader.cancel().catch(() => {
      });
      reader.releaseLock();
    }
  }

  // lib/browser-vision/visionTool.ts
  init_v4();

  // lib/browser-vision/screenshot-state.ts
  function captureScale(viewport, full, maxDimension, maxCanvasPixels) {
    const byViewport = Math.min(1, maxDimension / Math.max(1, viewport.width, viewport.height));
    const byBudget = Math.sqrt(maxCanvasPixels / Math.max(1, full.width * full.height));
    return Math.max(0.1, Math.min(byViewport, byBudget));
  }

  // lib/browser-vision/visionTool.ts
  async function settle(signal2, ms = 150) {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    await new Promise((r) => setTimeout(r, ms));
    signal2.throwIfAborted();
  }
  async function postJson(url2, body, signal2) {
    const r = await fetch(url2, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: signal2 });
    return readApiResponse(r);
  }
  function assertCapturePage(page) {
    if (location.pathname !== page || !allowedPage(page)) throw new Error("This page is protected or the task moved to a different page.");
    if (document.querySelector("[data-sensitive-page]")) throw new Error("This page contains protected information.");
  }
  async function captureScreen(input, signal2, options = {}) {
    const excluded = options.privateFeed ? SENSITIVE_SELECTOR + ", input, textarea, select, [contenteditable], canvas, video, [data-live-feed]" : SENSITIVE_SELECTOR;
    const maxDimension = options.maxDimension ?? VISION_POLICY.maxDimension;
    const quality = options.quality ?? 0.76;
    assertCapturePage(location.pathname);
    signal2.throwIfAborted();
    let target = document.body;
    if (input.scope === "element") {
      if (!input.selector) throw new Error("Element scope needs a selector.");
      try {
        target = document.querySelector(input.selector);
      } catch {
        throw new Error("Invalid CSS selector.");
      }
      if (!target || !(target instanceof HTMLElement)) throw new Error("No matching HTML element.");
      if (target.closest(excluded)) throw new Error("Selected element is protected.");
      if (!target.getClientRects().length) throw new Error("Selected element is not visible.");
    }
    const fullW = input.scope === "element" ? Math.max(target.scrollWidth, target.getBoundingClientRect().width) : Math.max(document.documentElement.scrollWidth, innerWidth);
    const fullH = input.scope === "element" ? Math.max(target.scrollHeight, target.getBoundingClientRect().height) : Math.max(document.documentElement.scrollHeight, innerHeight);
    const viewportScope = input.scope === "viewport";
    if (!viewportScope && fullW * fullH > VISION_POLICY.maxCapturePixels) throw new Error("Page is too large. Inspect a smaller element.");
    if (viewportScope) await settle(signal2);
    const sx = scrollX, sy = scrollY;
    const page = location.href;
    const scale = viewportScope ? captureScale({ width: innerWidth, height: innerHeight }, { width: fullW, height: fullH }, maxDimension, VISION_POLICY.maxCapturePixels) : Math.min(1, maxDimension / Math.max(fullW, fullH));
    const { domToCanvas: domToCanvas2 } = await Promise.resolve().then(() => (init_dist(), dist_exports));
    let timer;
    const abortPromise = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("Screenshot capture timed out.")), VISION_POLICY.captureTimeoutMs);
    });
    try {
      const canvas = await Promise.race([domToCanvas2(target, {
        width: Math.ceil(fullW),
        height: Math.ceil(fullH),
        scale,
        quality,
        timeout: 7e3,
        maximumCanvasSize: viewportScope ? Math.ceil(Math.max(fullW, fullH) * scale) : maxDimension,
        backgroundColor: getComputedStyle(document.body).backgroundColor || "#ffffff",
        filter: (n) => !(n instanceof Element && n.closest(excluded)),
        onCloneEachNode: (n) => {
          if (n.nodeType === Node.TEXT_NODE) n.textContent = redact(n.textContent || "");
          if (n instanceof HTMLInputElement || n instanceof HTMLTextAreaElement) {
            n.value = "";
            n.setAttribute("value", "");
            if (n instanceof HTMLTextAreaElement) n.textContent = "";
          }
          if (n instanceof Element) {
            for (const a of Array.from(n.attributes)) if (/value|token|secret|password|href|srcdoc/i.test(a.name)) n.removeAttribute(a.name);
          }
        }
      }), abortPromise]);
      signal2.throwIfAborted();
      assertCapturePage(new URL(page).pathname);
      if (location.href !== page) throw new Error("Page moved during capture; inspect again when it is stable.");
      if (!viewportScope && (scrollX !== sx || scrollY !== sy)) throw new Error("Page moved during capture; inspect again when it is stable.");
      let output = canvas;
      if (viewportScope) {
        output = document.createElement("canvas");
        output.width = Math.max(1, Math.round(innerWidth * scale));
        output.height = Math.max(1, Math.round(innerHeight * scale));
        const ctx = output.getContext("2d");
        if (!ctx) throw new Error("Screenshot canvas unavailable.");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, output.width, output.height);
        const cx = Math.min(Math.max(0, Math.round(scrollX * scale)), Math.max(0, canvas.width - output.width));
        const cy = Math.min(Math.max(0, Math.round(scrollY * scale)), Math.max(0, canvas.height - output.height));
        ctx.drawImage(canvas, cx, cy, output.width, output.height, 0, 0, output.width, output.height);
      }
      const image = output.toDataURL("image/jpeg", quality);
      if (image.length > 12e5) throw new Error("Screenshot exceeds the size limit. Use a smaller element.");
      return { image, width: output.width, height: output.height };
    } finally {
      clearTimeout(timer);
    }
  }
  function createVisionTool(context) {
    let captured = 0;
    return tool({
      description: "look_at_screen: inspect an image, chart, layout or visual state when DOM text is insufficient. Returns visual observations, not proof of action success. At most two per task; protected content is excluded.",
      inputSchema: external_exports.object({ question: external_exports.string().min(1).max(1e3), reason: external_exports.string().min(1).max(500), scope: external_exports.enum(["viewport", "full_page", "element"]).default("viewport"), selector: external_exports.string().max(300).optional() }),
      execute: async function(input, { signal: signal2 }) {
        assertCapturePage(context.page);
        if (captured >= context.maxScreenshots) return "Screenshot limit reached. Do not retry or bypass it; continue with safe DOM inspection.";
        try {
          const { image } = await captureScreen(input, signal2);
          captured++;
          const result2 = await postJson("/api/agent/vision", { ...input, image, page: context.page, executionId: context.executionId }, signal2);
          return JSON.stringify({ answer: result2.answer, observations: result2.observations, uncertain: result2.uncertain, remaining: result2.remaining });
        } catch (e) {
          if (signal2.aborted) throw e;
          console.error("[vision-capture] capture_failed");
          return "Visual inspection failed: " + (e instanceof Error ? e.message : "Capture unavailable") + ". Do not bypass privacy restrictions.";
        }
      }
    });
  }

  // lib/browser-vision/live-feed-publisher.ts
  var CAPTURE_ATTEMPTS = 2;
  var noop = { dispose: () => {
  }, status: () => {
  }, target: () => {
  }, failures: () => 0, snapshot: async () => false, action: (i) => ({ kind: i.kind, label: i.label, at: Date.now(), sequence: 0, status: i.status || "started" }) };
  function publishLiveFeed(args) {
    if (typeof BroadcastChannel === "undefined") return noop;
    const channel = new BroadcastChannel(args.channel);
    let cursor;
    let latest;
    let latestPage = "", revision = 0, actionSeq = 0, consecutiveFailures = 0, disposed = false;
    let queue = Promise.resolve(false);
    const viewers = /* @__PURE__ */ new Map();
    const abort = new AbortController();
    const send = (packet) => {
      if (!disposed) channel.postMessage(packet);
    };
    const stage = (s, message) => send({ type: "status", state: s === "capture_failed" ? "capture_failed" : "capturing", stage: s, message });
    const authorize = async () => {
      assertCapturePage(args.context.page);
      const d = await postJson("/api/agent/live-feed", { executionId: args.context.executionId, agentId: args.agentId, viewerPage: location.pathname, mode: "publisher" }, abort.signal);
      if (d.userId !== args.userId || d.channel !== args.channel) throw new Error("Session authorization changed");
    };
    const point = (el) => {
      if (!el || !el.isConnected || el.closest(SENSITIVE_SELECTOR)) return void 0;
      const box = el.getBoundingClientRect();
      const x = (box.x + box.width / 2) / innerWidth, y = (box.y + box.height / 2) / innerHeight;
      if (x < 0 || x > 1 || y < 0 || y > 1) return void 0;
      return { x, y };
    };
    const snapshot = (label = "Current work area") => {
      queue = queue.then(async () => {
        if (disposed) return false;
        stage("capture_queued");
        let lastError;
        for (let attempt = 1; attempt <= CAPTURE_ATTEMPTS && !disposed; attempt++) {
          try {
            await authorize();
            stage("capturing");
            const page = location.pathname;
            const frame = await captureScreen({ question: "", reason: "", scope: "viewport" }, abort.signal, { maxDimension: 640, quality: 0.55, privateFeed: true });
            await authorize();
            if (disposed || page !== location.pathname) return false;
            latest = { type: "frame", image: frame.image, at: Date.now(), width: frame.width, height: frame.height, cursor, label, sequence: ++revision };
            latestPage = page;
            consecutiveFailures = 0;
            send(latest);
            for (const v of viewers.values()) v.revision = revision;
            return true;
          } catch (error40) {
            lastError = error40;
            const authorization = error40 instanceof Error && /protected|authorization|different page/i.test(error40.message);
            if (authorization) {
              latest = void 0;
              break;
            }
            if (attempt < CAPTURE_ATTEMPTS) await new Promise((r) => setTimeout(r, 400));
          }
        }
        if (disposed) return false;
        consecutiveFailures++;
        console.error("[agent-screenshot] Capture failed; the last good screenshot stays visible.", lastError instanceof Error ? lastError.name : "UnknownError");
        if (!latest) send({ type: "status", state: "unavailable", stage: "capture_failed", message: "Screenshot unavailable: the work area is protected, moved, or could not be captured. No substitute image is shown." });
        else stage("capture_failed", "The newest screenshot could not be captured; showing the previous one.");
        return false;
      });
      return queue;
    };
    const commands = /* @__PURE__ */ new Set();
    channel.onmessage = async ({ data: d }) => {
      if (!d || disposed) return;
      if (d.type === "watch" && typeof d.viewerId === "string" && Number.isFinite(d.width)) {
        for (const [id, v] of viewers) if (Date.now() - v.seen > 1e4) viewers.delete(id);
        const viewer = viewers.get(d.viewerId) || { seen: 0, revision: 0 };
        viewer.seen = Date.now();
        viewers.set(d.viewerId, viewer);
        if (latest && viewer.revision !== revision) {
          try {
            await authorize();
            if (latest && latestPage === location.pathname) {
              send(latest);
              viewer.revision = revision;
            }
          } catch {
            latest = void 0;
            send({ type: "status", state: "unavailable", stage: "delivery_failed", message: "Screenshots are withheld because access or the approved page changed." });
          }
        }
      } else if (d.type === "unwatch") viewers.delete(d.viewerId);
      else if (d.type === "snapshot_request" && viewers.has(d.viewerId)) void snapshot("Requested screenshot");
      else if (d.type === "command" && ["pause", "resume", "stop"].includes(d.command) && !commands.has(d.requestId)) {
        commands.add(d.requestId);
        if (commands.size > 100) commands.delete(commands.values().next().value);
        try {
          await authorize();
          await args.command(d.command);
          send({ type: "ack", requestId: d.requestId, ok: true });
        } catch {
          send({ type: "ack", requestId: d.requestId, ok: false });
        }
      }
    };
    return {
      snapshot,
      target: (el) => {
        const p = point(el);
        if (p) cursor = { ...p, kind: "target", at: Date.now() };
      },
      action: ({ kind, el, label, keys, direction, status = "started" }) => {
        const p = point(el);
        const action = { kind, x: p?.x, y: p?.y, label, keys, direction, at: Date.now(), sequence: ++actionSeq, status };
        if (p) cursor = { ...p, kind: kind === "click" || kind === "select" ? "click" : "target", at: action.at, actor: "agent" };
        send({ type: "action", action });
        return action;
      },
      status: (state, message) => send({ type: "status", state, message }),
      failures: () => consecutiveFailures,
      dispose: () => {
        send({ type: "status", state: "ended" });
        disposed = true;
        latest = void 0;
        abort.abort();
        viewers.clear();
        channel.close();
      }
    };
  }

  // lib/browser-vision/execution-control.ts
  var ExecutionControl = class {
    constructor(signal2, inspect) {
      this.signal = signal2;
      this.inspect = inspect;
      this.paused = false;
      this.needsInspection = false;
      this.wake = null;
      this.note = "";
      this.generation = 0;
    }
    get isPaused() {
      return this.paused;
    }
    pause() {
      this.generation++;
      this.paused = true;
      this.needsInspection = true;
    }
    /** `note` is handed to the model with the next tool result (e.g. "the member edited this page; keep their changes"). */
    resume(note = "") {
      this.note = note;
      this.paused = false;
      this.wake?.();
      this.wake = null;
    }
    /** Message for the action that was skipped at this boundary; consumed once. */
    takeNote() {
      const n = this.note;
      this.note = "";
      return n;
    }
    async boundary() {
      this.signal.throwIfAborted();
      if (!this.paused && !this.needsInspection) return false;
      while (this.paused || this.needsInspection) {
        if (this.paused) await new Promise((resolve, reject) => {
          const cleanup = () => this.signal.removeEventListener("abort", abort);
          const abort = () => {
            cleanup();
            this.wake = null;
            reject(new Error("Stopped"));
          };
          this.wake = () => {
            cleanup();
            resolve();
          };
          this.signal.addEventListener("abort", abort, { once: true });
        });
        this.signal.throwIfAborted();
        const generation = this.generation;
        await this.inspect();
        this.signal.throwIfAborted();
        if (generation === this.generation && !this.paused) this.needsInspection = false;
      }
      return true;
    }
  };

  // lib/browser-vision/outcome-verification.ts
  var OutcomeVerification = class {
    constructor() {
      this.revision = 0;
      this.evidence = /* @__PURE__ */ new Map();
      this.verifiedRevision = -1;
      this.issue = "No outcome check has been recorded.";
      this.attempts = 0;
    }
    static {
      this.MAX_COMPLETION_ATTEMPTS = 3;
    }
    changed() {
      this.revision++;
      this.verifiedRevision = -1;
    }
    record(check2, page, result2, explicit = true) {
      this.issue = result2.ok ? "" : result2.reason;
      if (result2.invalid) {
        this.verifiedRevision = -1;
        return;
      }
      const key = `${page}|${check2.selector}|${check2.expect}`;
      if (!this.evidence.has(key) && this.evidence.size >= 24) {
        this.issue = "Outcome-check limit reached. Narrow the task before continuing.";
        this.verifiedRevision = -1;
        return;
      }
      this.evidence.set(key, { check: check2, page, ok: result2.ok, revision: this.revision, explicit });
      if (explicit && result2.ok) this.verifiedRevision = this.revision;
      if (!result2.ok) this.verifiedRevision = -1;
    }
    async recheck(page, observe) {
      const entries = [...this.evidence.values()].filter((e) => e.page === page);
      for (const e of entries) {
        const r = await observe(e.check);
        e.ok = r.ok;
        if (!r.ok) {
          this.issue = r.reason;
          this.verifiedRevision = -1;
        }
      }
      const unresolved = [...this.evidence.values()].some((e) => !e.ok);
      const ready = entries.some((e) => e.explicit && e.ok) && this.verifiedRevision === this.revision && !unresolved;
      if (ready) this.issue = "";
      else if (!this.issue) this.issue = "A fresh outcome check is required after the last action or page change.";
      return ready;
    }
    get report() {
      const all = [...this.evidence.values()];
      const matched = all.filter((e) => e.ok).length;
      return { checked: all.length, matched, unmatched: all.length - matched, lastIssue: this.issue };
    }
    feedback() {
      return `Completion is not confirmed: ${this.issue || "Verify the requested outcome."} Inspect the current page and use verify_action for each requested outcome, including saved status when saving. Wait for pending updates. Correct selectors with verify_task if necessary. Do not repeat a send, payment, submission or other consequential action. If blocked, use done with success false and describe the blocker. Verification-only recovery is bounded.`;
    }
    /** Replace mistaken selectors as an explicit, whole-task verification plan, not a mutation. */
    replaceChecks() {
      this.evidence.clear();
      this.verifiedRevision = -1;
      this.issue = "The revised outcome checks have not run yet.";
    }
  };
  function observeOutcome(check2, doc, protectedSelector) {
    let el;
    try {
      el = doc.querySelector(check2.selector);
    } catch {
      return { ok: false, invalid: true, reason: "The outcome selector is invalid. Use standard CSS, not text= or :has-text()." };
    }
    if (!el) return { ok: false, reason: "The expected result control is not present on this page." };
    if (el.closest(protectedSelector)) return { ok: false, invalid: true, reason: "The result is protected and requires your review." };
    const style = doc.defaultView.getComputedStyle(el);
    const visible = el.getClientRects().length > 0 && style.visibility !== "hidden" && style.display !== "none";
    const ok = check2.expect === "visible" ? visible : check2.expect === "expanded" ? visible && el.getAttribute("aria-expanded") === "true" : check2.expect === "value" ? visible && "value" in el && String(el.value) === check2.value : visible && !!check2.value && !!el.textContent?.includes(check2.value);
    return { ok, reason: ok ? "" : check2.expect === "value" ? "The field does not contain the requested value." : check2.expect === "text" ? "The expected result text has not appeared." : "The expected visible state is not present." };
  }
  async function waitForOutcome(check2, observe, guard, timeoutMs = 4e3) {
    const deadline = Date.now() + timeoutMs;
    for (; ; ) {
      guard();
      const result2 = observe(check2);
      if (result2.ok || result2.invalid || Date.now() >= deadline) return result2;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  async function guardCompletionResponse(payload, decide) {
    const message = payload?.choices?.[0]?.message;
    if (!message) return false;
    const call = message.tool_calls?.[0]?.function;
    let source;
    const parsed = (() => {
      try {
        const raw = call?.arguments ?? message.content;
        if (typeof raw !== "string") return false;
        const cleaned = raw.trim().replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
        source = JSON.parse(cleaned);
        if (source?.name === "AgentOutput") source = typeof source.arguments === "string" ? JSON.parse(source.arguments) : source.arguments;
        if (source?.type === "function") source = typeof source.function?.arguments === "string" ? JSON.parse(source.function.arguments) : source.function?.arguments;
        if (typeof source?.action === "string") source.action = JSON.parse(source.action);
        const action = source?.action || source;
        if (!action || !("done" in action)) return false;
        const input2 = typeof action.done === "string" ? { text: action.done, success: true } : action.done;
        return { source, input: input2 };
      } catch {
        return null;
      }
    })();
    if (!parsed) return false;
    const { source: parsedSource, input } = parsed;
    const next = await decide(input || {});
    source = parsedSource;
    const normalized = { ...source.action ? source : {}, action: { [next.name]: next.input } };
    message.content = null;
    message.tool_calls = [{ id: message.tool_calls?.[0]?.id || "completion-feedback", type: "function", function: { name: "AgentOutput", arguments: JSON.stringify(normalized) } }];
    return true;
  }

  // lib/browser-vision/runtime.ts
  var TOOL_ACTION_KIND = { look_at_screen: { kind: "look", label: "Looking at the screen" }, verify_action: { kind: "verify", label: "Verifying the result" }, verify_task: { kind: "verify", label: "Checking task outcomes" }, check_task_result: { kind: "verify", label: "Reviewing completion evidence" }, navigate_app: { kind: "navigate", label: "Opening another page in the app" }, wait: { kind: "wait", label: "Waiting for the page" }, ask_user: { kind: "wait", label: "Asking you a question" } };
  var POINTER_TOOLS = ["click_element_by_index", "input_text", "select_dropdown_option", "scroll", "scroll_horizontally"];
  var MAX_CAPTURE_FAILURES = 3;
  var RESUME_NOTES = {
    continue: "The paused action was not executed. The member stepped in and edited this work area themselves while you waited. Their changes take priority: a fresh page inspection completed; keep every change they made, do not undo or overwrite it, and continue only with what still remains of the task using the new page state. If this page shows older saved content than expected, use the page's own refresh or reopen controls before editing.",
    reassess: "The paused action was not executed. The member stepped in and changed this work area, then asked you to reassess. A fresh page inspection completed: compare the current page with the original task, state in one sentence what changed and what still remains, preserve the member's edits, then continue with the updated plan.",
    plain: "The paused action was not executed. A fresh page inspection completed; select the action again using the new state."
  };
  var active = false;
  function runBrowserTask(args) {
    const abort = new AbortController();
    let agent;
    let controller;
    let context;
    let queue = Promise.resolve();
    const outcomes = new OutcomeVerification();
    let completionAccepted = false;
    const steps = [];
    const ignored = /* @__PURE__ */ new Map();
    let observer;
    let publisher;
    let pauseTask = async () => {
    };
    let resumeTask = async () => {
    };
    const controls = new ExecutionControl(abort.signal, async () => {
      guard();
      protect();
      await controller.getBrowserState();
      await log2("inspecting", "page_task");
    });
    const guard = () => {
      abort.signal.throwIfAborted();
      assertCapturePage(context?.page || location.pathname);
    };
    const privateSelector = () => SENSITIVE_SELECTOR.replace(', [role="dialog"], [role="menu"]', "");
    const observe = (check2) => observeOutcome(check2, document, privateSelector());
    const verify = async (check2) => {
      await log2("verifying", "verify_action");
      const result2 = await waitForOutcome(check2, observe, guard);
      outcomes.record(check2, context.page, result2);
      await log2(result2.ok ? "verified" : "failed", "verify_action");
      return result2;
    };
    const recheck = () => outcomes.recheck(context.page, (check2) => waitForOutcome(check2, observe, guard, 1200));
    const protect = () => {
      document.querySelectorAll(privateSelector()).forEach((el) => {
        if (!ignored.has(el)) {
          ignored.set(el, el.getAttribute("data-page-agent-ignore"));
          el.setAttribute("data-page-agent-ignore", "true");
        }
      });
    };
    const log2 = (event, name, durationMs = 0) => {
      const work = async () => {
        if (!context) return;
        const r = await fetch("/api/agent/execution", { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...context, event, tool: name, durationMs }) });
        if (!r.ok) throw new Error("Activity could not be recorded.");
        window.dispatchEvent(new Event("np:browser-activity"));
      };
      queue = queue.then(work);
      return queue;
    };
    const navigate = async (raw) => {
      guard();
      const url2 = new URL(raw, location.origin);
      url2.pathname = normalizeAppPath(url2.pathname);
      if (url2.origin !== location.origin || !allowedPage(url2.pathname) || url2.search || url2.hash || !args.navigate) throw new Error("This destination cannot be controlled in this app.");
      if (url2.pathname === location.pathname) return "Already on this page.";
      await queue;
      const r = await fetch("/api/agent/execution", { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...context, event: "navigate", destination: url2.pathname }), signal: abort.signal });
      await readApiResponse(r);
      abort.signal.throwIfAborted();
      publisher?.action({ kind: "navigate", label: "Opening " + url2.pathname });
      await args.navigate(url2.pathname, abort.signal);
      context.page = url2.pathname;
      guard();
      protect();
      outcomes.changed();
      publisher?.action({ kind: "navigate", label: "Opened " + url2.pathname, status: "completed" });
      args.onActivity?.({ type: "page", page: url2.pathname });
      await log2("inspecting", "navigate");
      return "Opened " + url2.pathname + ". Inspect the new page before acting.";
    };
    const done = (async () => {
      if (active) return { success: false, summary: "Another browser task is running. Stop it first.", steps, stopped: false };
      active = true;
      try {
        guard();
        const started = await postJson("/api/agent/execution", { approved: true, task: args.task, agentId: args.agentId, messageId: args.messageId, page: location.pathname }, abort.signal);
        context = { executionId: started.executionId, page: location.pathname, maxScreenshots: started.maxScreenshots };
        guard();
        args.onActivity?.({ type: "page", page: location.pathname });
        if (args.initialPath) await navigate(args.initialPath);
        const [{ PageAgentCore: PageAgentCore2 }, { PageController: PageController2 }] = await Promise.all([Promise.resolve().then(() => (init_page_agent_core(), page_agent_core_exports)), Promise.resolve().then(() => (init_page_controller(), page_controller_exports))]);
        protect();
        observer = new MutationObserver(protect);
        observer.observe(document.body, { childList: true, subtree: true });
        controller = new PageController2({ enableMask: true, interactiveBlacklist: [() => document.querySelector("[data-concierge-widget]") || document.createElement("div")] });
        agent = new PageAgentCore2({
          baseURL: "/api/agent/llm",
          model: args.model || "default",
          apiKey: "<REDACTED_CREDENTIAL>",
          pageController: controller,
          maxSteps: args.maxSteps ?? 25,
          stepDelay: 0.4,
          language: "en-US",
          maxRetries: 1,
          customFetch: async (_url2, init) => {
            guard();
            await queue;
            const response = await fetch("/api/agent/llm", { ...init, credentials: "same-origin", headers: { ...init?.headers, "x-browser-execution": context.executionId, "x-browser-page": context.page }, signal: abort.signal });
            if (!response.ok) return response;
            const payload = await response.clone().json().catch(() => null);
            const changed = await guardCompletionResponse(payload, async (input) => {
              guard();
              if (input.success === false) return { name: "done", input };
              const ready = !controls.isPaused && await recheck();
              if (ready && (publisher?.failures() || 0) === 0) {
                completionAccepted = true;
                return { name: "done", input: { ...input, success: true } };
              }
              outcomes.attempts++;
              if (outcomes.attempts > OutcomeVerification.MAX_COMPLETION_ATTEMPTS) return { name: "done", input: { success: false, text: "Outcome checks remain incomplete after bounded verification recovery. " + outcomes.report.lastIssue } };
              return { name: "check_task_result", input: {} };
            });
            if (!changed) return response;
            const headers = new Headers(response.headers);
            headers.delete("content-length");
            headers.delete("content-encoding");
            headers.set("content-type", "application/json");
            return new Response(JSON.stringify(payload), { status: response.status, headers });
          },
          instructions: { system: started.instructions + "\n" + browserVisionSkill.instructions + '\nOperate the signed-in app interface. Use navigate_app for approved in-app routes; it preserves this task across pages. Do not read or interact with ignored assistant panels. Normal member screens, menus, dialogs, draft editing and Save are permitted using the signed-in account permissions. Use the visual editor Layers panel to select canvas content and its inspector fields to edit it; do not interact with embedded frames. Never send, publish, delete, pay, change credentials or submit unrelated forms. Verify a saved status after draft edits; a changed input alone is not a saved draft. In the Visual website builder use selector .vb-title [role="status"] with expect text and value Saved. Wait for autosave before checking it. Before done, verify each requested outcome with verify_action, including both changed values and saved status. A field echo, click, or navigation alone does not prove completion. Use verify_task to submit or correct a whole-task list of outcome checks. Failed checks are feedback: inspect the actual state, wait for pending updates, correct the check or make a safe correction, then verify again. Never repeat consequential actions. check_task_result returns missing evidence to you; it is not a terminal failure. If genuinely blocked, done success=false must explain what was achieved, the blocker and what is needed next. Use no raw JavaScript.' },
          transformPageContent: (content) => redact(content),
          onBeforeStep: async () => {
            await controls.boundary();
            guard();
            protect();
          },
          customTools: { navigate_app: tool({ description: "Navigate inside the signed-in NP Sprout app without losing this task. Use a permitted path, for example /website-builder, /workspace or a visible visual-editor link. Never external URLs.", inputSchema: external_exports.object({ path: external_exports.string().max(300) }), execute: async ({ path }) => navigate(path) }), look_at_screen: createVisionTool(context), verify_action: tool({
            description: 'Verify an actual resulting state using a standard browser CSS selector, e.g. input[aria-label="Website name"] or [role="status"]. Never use Playwright text=, :has-text(), or Puppeteer ::-p-text() selectors. Use after clicks and changes. This observes the DOM; a visual guess is not verification.',
            inputSchema: external_exports.object({ selector: external_exports.string().min(1).max(300), expect: external_exports.enum(["visible", "text", "value", "expanded"]), value: external_exports.string().max(500).optional() }),
            execute: async (input) => {
              const result2 = await verify(input);
              return result2.ok ? "Verified expected DOM state. Check every other requested outcome before done." : "Verification failed: " + result2.reason + " Inspect the current state before correcting the check or action. Do not repeat consequential actions.";
            }
          }), verify_task: tool({
            description: "Verify all requested task outcomes together, or replace mistaken selectors with a corrected full list. Include changed fields and persisted saved status. This only reads the page and never performs actions.",
            inputSchema: external_exports.object({ checks: external_exports.array(external_exports.object({ selector: external_exports.string().min(1).max(300), expect: external_exports.enum(["visible", "text", "value", "expanded"]), value: external_exports.string().max(500).optional() })).min(1).max(12) }),
            execute: async ({ checks }) => {
              outcomes.replaceChecks();
              for (const check2 of checks) await verify(check2);
              return await recheck() ? "All submitted outcome checks matched. You may finish if they cover the full user request." : outcomes.feedback();
            }
          }), check_task_result: tool({
            description: "Inspect completion feedback without repeating an action. Use verify_action or verify_task to close the observed gaps.",
            inputSchema: external_exports.object({}),
            execute: async () => {
              await log2("verifying", "check_task_result");
              return outcomes.feedback();
            }
          }) }
        });
        const getTarget = (index) => {
          const el = controller.selectorMap?.get(index)?.ref;
          if (!el || !el.isConnected || el.closest(privateSelector())) throw new Error("Missing or protected target.");
          if (el.ownerDocument !== document) throw new Error("Frame interaction is disabled.");
          const label = [el.textContent, el.getAttribute("aria-label"), el.getAttribute("title"), el.getAttribute("name"), el.getAttribute("id")].join(" ");
          if (/\b(pay|buy|purchase|delete|remove|unsubscribe|send|submit|publish|republish|sign out|log out|password|billing|exit editor)\b/i.test(label)) throw new Error("This consequential action requires the member.");
          if (el.closest("form") && el.matches('button:not([type="button"]),input[type="submit"]') && !/\b(save|search|filter)\b/i.test(label)) throw new Error("Form submission requires the member.");
          const a = el.closest("a");
          if (a?.href && (new URL(a.href).origin !== location.origin || !allowedPage(new URL(a.href).pathname))) throw new Error("This link is outside the permitted app screens.");
          return el;
        };
        for (const name of ["click_element_by_index", "input_text", "select_dropdown_option", "scroll", "scroll_horizontally"]) {
          const original = agent.tools.get(name);
          if (!original) continue;
          if (started.readOnly && ["click_element_by_index", "input_text", "select_dropdown_option"].includes(name)) {
            agent.tools.delete(name);
            continue;
          }
          agent.tools.set(name, { ...original, execute: async function(input, ctx) {
            guard();
            const before = Date.now();
            let el;
            if (typeof input.index === "number") el = getTarget(input.index);
            if (["input_text", "select_dropdown_option"].includes(name) && hasSensitiveRequest(String(input.text || ""))) throw new Error("Sensitive text cannot be entered by the agent.");
            await log2(name === "click_element_by_index" ? "identified" : name === "input_text" ? "verifying" : "scrolled", name);
            if (name === "click_element_by_index") await log2("clicking", name);
            if (el) publisher?.target(el);
            const kind = name === "click_element_by_index" ? "click" : name === "input_text" ? "type" : name === "select_dropdown_option" ? "select" : "scroll";
            const direction = name === "scroll" ? input.down === false ? "up" : "down" : name === "scroll_horizontally" ? input.right === false ? "left" : "right" : void 0;
            const actionLabel = kind === "click" ? "Clicking" : kind === "type" ? "Typing into a field" : kind === "select" ? "Choosing an option" : "Scrolling " + direction;
            publisher?.action({ kind, el, label: actionLabel, direction, keys: kind === "type" ? "Text (hidden)" : void 0 });
            const settle2 = (status2) => publisher?.action({ kind, el, label: status2 === "completed" ? kind === "click" ? "Clicked" : kind === "type" ? "Typed into a field" : kind === "select" ? "Chose an option" : "Scrolled " + direction : actionLabel + " failed", direction, status: status2 });
            const destination = el?.closest("[data-agent-navigation]")?.getAttribute("data-agent-navigation");
            if (name === "click_element_by_index" && destination) {
              const result3 = await navigate(destination);
              settle2("completed");
              return result3;
            }
            const link = el?.closest("a");
            if (name === "click_element_by_index" && link?.href && new URL(link.href).pathname !== context.page) {
              const result3 = await navigate(link.href);
              settle2("completed");
              return result3;
            }
            let result2;
            if (["input_text", "click_element_by_index", "select_dropdown_option"].includes(name)) outcomes.changed();
            try {
              result2 = await original.execute.call(this, input, ctx);
              guard();
            } catch (e) {
              settle2("failed");
              throw e;
            }
            if (name === "input_text") {
              const ok = !!el && "value" in el && el.value === input.text;
              await log2(ok ? "typed" : "failed", name, Date.now() - before);
              if (ok) await log2("verified", "verify_action");
              settle2(ok ? "completed" : "failed");
              if (!ok) return "Input verification failed.";
            } else {
              if (name === "click_element_by_index" || name === "select_dropdown_option") {
                if (name === "select_dropdown_option") await log2("selected", name, Date.now() - before);
              }
              settle2("completed");
            }
            return result2;
          } });
        }
        if (started.readOnly) agent.tools.delete("navigate_app");
        agent.tools.delete("execute_javascript");
        for (const [name, original] of agent.tools) agent.tools.set(name, { ...original, execute: async function(input, ctx) {
          if (await controls.boundary()) return controls.takeNote() || RESUME_NOTES.plain;
          guard();
          const announce = POINTER_TOOLS.includes(name) ? void 0 : TOOL_ACTION_KIND[name];
          if (announce) publisher?.action({ kind: announce.kind, label: announce.label });
          let failed = false;
          try {
            const result2 = await original.execute.call(this, input, ctx);
            failed = /verification failed|completion is not confirmed/i.test(String(result2));
            return result2;
          } catch (e) {
            failed = true;
            throw e;
          } finally {
            if (announce) publisher?.action({ kind: announce.kind, label: announce.label, status: failed ? "failed" : "completed" });
            if (!abort.signal.aborted) {
              await publisher?.snapshot("After agent step");
              if ((publisher?.failures() || 0) >= MAX_CAPTURE_FAILURES && !controls.isPaused) {
                await pauseTask("user");
                publisher?.status("paused", "Paused: the work area could not be captured " + MAX_CAPTURE_FAILURES + " times in a row. Resume when the page is ready.");
              }
            }
          }
        } });
        pauseTask = async (by) => {
          if (controls.isPaused && by !== "member_control") return;
          outcomes.changed();
          completionAccepted = false;
          controls.pause();
          if (by === "member_control") {
            await log2("user_intervention", "page_task");
            await log2("yielded", "page_task");
          } else await log2("paused", "page_task");
          publisher?.status("paused");
          void publisher?.snapshot("Paused work area");
          args.onActivity?.({ type: "paused", by: by || "user" });
        };
        resumeTask = async (mode) => {
          if (!controls.isPaused) return;
          if (mode === "continue" || mode === "reassess") {
            await log2("user_resumed", "page_task");
            await log2("reassessing", "page_task");
          } else await log2("resumed", "page_task");
          controls.resume(RESUME_NOTES[mode || "plain"]);
          publisher?.status("running");
          args.onActivity?.({ type: "resumed", mode: mode || "plain" });
        };
        publisher = publishLiveFeed({ context, agentId: args.agentId, userId: started.userId, channel: started.feedChannel, command: async (command) => {
          if (command === "pause") await pauseTask("user");
          else if (command === "resume") await resumeTask("plain");
          else {
            abort.abort();
            void agent?.stop();
          }
        } });
        await publisher.snapshot("Starting work area");
        if (args.onAskUser) agent.onAskUser = async (q) => {
          await log2("waiting", "page_task");
          return Promise.race([args.onAskUser(q), new Promise((_, reject) => abort.signal.addEventListener("abort", () => reject(new Error("Stopped")), { once: true }))]);
        };
        agent.addEventListener("activity", (ev) => {
          const d = ev.detail;
          if (!d) return;
          if (d.type === "executing") args.onActivity?.({ type: "executing", tool: d.tool, input: "" });
          if (d.type === "executed") {
            const s = { tool: d.tool, input: "", output: "", ok: !/(^error|failed|❌|limit reached|completion is not confirmed)/i.test(d.output || "") };
            steps.push(s);
            args.onActivity?.({ type: "executed", ...s });
            if (!s.ok) void log2("failed", s.tool).catch(() => {
            });
          }
          if (d.type === "thinking" || d.type === "retrying") args.onActivity?.({ type: d.type });
        });
        const r = await agent.execute(args.task);
        await queue;
        const success2 = r.success && completionAccepted && !controls.isPaused && !abort.signal.aborted && await recheck();
        const verification = outcomes.report;
        const status = abort.signal.aborted ? "stopped" : success2 ? "completed" : verification.matched > 0 ? "partial" : verification.checked > 0 || outcomes.attempts > 0 ? "blocked" : "failed";
        await log2(success2 ? "finished" : abort.signal.aborted ? "stopped" : "errored", "page_task");
        const summary = abort.signal.aborted ? "Stopped by you. Existing changes were not repeated or rolled back." : success2 ? redact(String(r.data || "The requested outcome checks passed.")).slice(0, 2600) + ` Verified ${verification.matched} outcome check(s).` : outcomes.attempts > 0 || verification.unmatched > 0 ? `${verification.matched} of ${verification.checked} recorded outcome check(s) matched. ${verification.lastIssue || "The task did not reach a confirmed final state."} No consequential action was retried automatically. ${r.success ? "Inspect the work area before continuing." : redact(String(r.data || "Inspect the work area before continuing.")).slice(0, 1200)}` : redact(String(r.data || "The task could not finish.")).slice(0, 3e3);
        return { success: success2, summary, steps, stopped: abort.signal.aborted, status, verification };
      } catch (e) {
        if (context) await log2(abort.signal.aborted ? "stopped" : "errored", "page_task").catch(() => {
        });
        const message = abort.signal.aborted ? "Stopped by you." : e instanceof Error ? e.message : "Browser tool unavailable.";
        args.onActivity?.({ type: "error", message });
        return { success: false, summary: message, steps, stopped: abort.signal.aborted, status: abort.signal.aborted ? "stopped" : "failed", verification: outcomes.report };
      } finally {
        publisher?.dispose();
        observer?.disconnect();
        agent?.dispose();
        controller?.dispose();
        ignored.forEach((v, e) => v === null ? e.removeAttribute("data-page-agent-ignore") : e.setAttribute("data-page-agent-ignore", v));
        active = false;
      }
    })();
    return { done, stop: () => {
      abort.abort();
      void agent?.stop();
    }, pause: (by) => {
      void pauseTask(by).catch(() => {
      });
    }, resume: (mode) => {
      void resumeTask(mode).catch(() => {
      });
    } };
  }

  // tests/outcome-runtime-fixture.ts
  var w = window;
  w.startOutcomeTest = (task) => {
    w.testHandle = runBrowserTask({ task, agentId: "team-maildred", maxSteps: 12 });
    w.testHandle.done.then((result2) => {
      w.testResult = result2;
    });
  };
  w.fixtureReady = true;
})();
/*! Bundled license information:

ai-motion/build/Motion.js:
  (**
   * AI Motion - WebGL2 animated border with AI-style glow effects
   *
   * @author Simon<gaomeng1900@gmail.com>
   * @license MIT
   * @repository https://github.com/gaomeng1900/ai-motion
   *)
*/
