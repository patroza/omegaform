/**
 * The values of a form while people edit them: plain data, without a page. Every function returns another draft and
 * leaves the given one as it is.
 *
 * **Example** (Editing and checking)
 *
 * ```ts
 * const draft = Draft.make(Supplier, { name: "Ada" })
 *
 * const edited = pipe(draft, Draft.set("name", "Grace"), Draft.addRow("contacts"))
 *
 * Draft.isDirty(edited) // true
 * Draft.check(edited) // the decoded value, or every issue with its path
 * ```
 */
import { Equal, Predicate, Result } from "effect";
import { dual } from "effect/Function";
import * as Pipeable from "effect/Pipeable";
import { issuesFor } from "./core/form/all.js";
import { writeBranch } from "./core/form/branch.js";
import { wholeDays } from "./core/form/days.js";
import * as Values from "./core/form/draft.js";
import { begin, changed } from "./core/form/model.js";
import * as Rows from "./core/form/row-edits.js";
import { opened, unwrapped } from "./core/form/secrets.js";
import { choose, settle } from "./core/form/unions.js";
import * as Path from "./core/path.js";
const TypeId = "~OmegaForm/Draft";
// `Holding` and `Listing` check the path. That `path` is also a `Path<E>` only offers the paths while typing: with
// `P extends Path<E>`, TypeScript forgets the draft of a call inside another.
const variance = { _E: (e) => e };
const withState = (schema, state) => 
// SAFETY: the variance is there only for the types.
Object.assign(Object.create(Pipeable.Prototype), { [TypeId]: variance, schema, state });
// Nobody sees an error of a draft before `check`, so an edit has nothing to look at.
const rulesOf = ({ ast }) => ({
    ast: opened(ast),
    check: Result.succeed,
    choose,
    settle
});
const startOf = (schema, initial) => {
    const ast = opened(schema.ast);
    return begin(Values.start(ast, unwrapped(initial)));
};
const written = (rules, model, path, value) => {
    const { ast } = rules;
    if (Rows.isNowhere(ast, model.draft, path))
        return model;
    const isTag = Path.segments(path).at(-1) === "_tag";
    const draft = (isTag ? writeBranch : Values.write)(ast, model.draft, path, unwrapped(value), choose);
    return changed(rules, model, draft, path);
};
/**
 * The values a form starts from: `initial`, and what the schema gives the fields it leaves out.
 *
 * @category constructors
 */
export const make = (schema, initial) => withState(schema, startOf(schema, initial));
/**
 * Every value, encoded and not checked. Any field may be missing.
 *
 * @category getters
 */
// SAFETY: a draft starts from its schema, and takes only values for its paths.
export const values = (self) => self.state.draft;
/**
 * The value at a path, or `undefined` where there is none yet.
 *
 * @category getters
 */
export const get = /* @__PURE__ */ (() => dual(2, (self, path) => Path.get(self.state.draft, path)))();
/**
 * Writes a value. `null`, `undefined` and `""` empty the field in the way the schema takes: `null`, no key,
 * `undefined` or an empty value. Where the branches of a union say it in different ways, it is one that the schema
 * accepts, also after later edits.
 *
 * @category combinators
 */
export const set = /* @__PURE__ */ (() => dual(3, (self, path, value) => withState(self.schema, written(rulesOf(self.schema), self.state, path, value))))();
/**
 * Adds a row at the end of a list: the one given, or an empty one.
 *
 * @category combinators
 */
export const addRow = /* @__PURE__ */ (() => dual((args) => Predicate.hasProperty(args[0], TypeId), (self, path, row) => withState(self.schema, Rows.addRow(rulesOf(self.schema), self.state, path, row))))();
/**
 * Takes out a row, counted from 0. The ones after it move up.
 *
 * @category combinators
 */
export const removeRow = /* @__PURE__ */ (() => dual(3, (self, path, index) => withState(self.schema, Rows.removeRow(rulesOf(self.schema), self.state, path, index))))();
/**
 * Whether anything differs from the start.
 *
 * @category getters
 */
export const isDirty = (self) => !Equal.equals(self.state.draft, self.state.baseline);
/**
 * Back to the values it was made with.
 *
 * @category combinators
 */
export const reset = (self) => withState(self.schema, begin(self.state.baseline));
/**
 * Starts again from what the schema gives, without `initial`. To empty one field, `set` it to `undefined`.
 *
 * @category combinators
 */
export const clear = (self) => make(self.schema);
/**
 * Decodes the values with the schema: the decoded value, or everything that is wrong.
 *
 * @category decoding
 */
export const check = (self) => issuesFor(self.schema)(wholeDays(opened(self.schema.ast), self.state.draft));
