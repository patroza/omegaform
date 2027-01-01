import { Array as Arr, Schema } from "effect";
/** What was typed of a date, one text for each part. */
export const DateParts = /* @__PURE__ */ (() => Schema.Struct({ day: Schema.String, month: Schema.String, year: Schema.String }))();
const names = ["day", "month", "year"];
const lastDay = (year, month) => {
    const date = new Date(0);
    // `Date.UTC` would move the years below 100 to the 1900s.
    date.setUTCFullYear(year, month, 0);
    return date.getUTCDate();
};
const upTo = (text, last) => /^\d{1,2}$/.test(text) && Number(text) >= 1 && Number(text) <= last;
const trimmed = ({ day, month, year }) => ({
    day: day.trim(),
    month: month.trim(),
    year: year.trim()
});
/** What to fix first, or `undefined` when the date exists. */
export const dateProblem = (typed) => {
    const parts = trimmed(typed);
    const missing = Arr.filter(names, (name) => parts[name] === "");
    if (missing.length > 0) {
        const params = { day: parts.day === "", month: parts.month === "", year: parts.year === "" };
        return { key: "validation.date.missing", params, parts: missing };
    }
    if (!upTo(parts.month, 12))
        return { key: "validation.date.month", parts: ["month"] };
    if (!/^\d{4}$/.test(parts.year))
        return { key: "validation.date.year", parts: ["year"] };
    const last = lastDay(Number(parts.year), Number(parts.month));
    return upTo(parts.day, last) ? undefined : { key: "validation.date.day", params: { last }, parts: ["day"] };
};
/** `YYYY-MM-DD`, or `undefined` when there is a problem. */
export const writeDate = (typed) => {
    if (dateProblem(typed) !== undefined)
        return undefined;
    const { day, month, year } = trimmed(typed);
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
};
const isoDate = /^(\d{4})-(\d{1,2})(?:-(\d{1,2})(T.*)?)?$/;
const unpadded = (digits) => digits.replace(/^0(?=\d)/, "");
/** Without leading zeros in day and month. Text that isn't a date goes whole in `day`. */
export const readDate = (text) => {
    const [, year, month, day = "", time] = isoDate.exec(text) ?? [];
    const unreadable = time !== undefined && Number.isNaN(Date.parse(text));
    return year === undefined || month === undefined || unreadable
        ? { day: text, month: "", year: "" }
        : { day: unpadded(day), month: unpadded(month), year };
};
/** Whether the text of a date has a time after it. */
export const hasTime = (text) => isoDate.exec(text)?.[4] !== undefined;
