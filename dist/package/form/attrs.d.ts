export type Attrs = Readonly<Record<string, string | undefined>>;
/** For a text that isn't prose. */
export declare const typing: {
    autocapitalize: string;
    autocorrect: string;
    spellcheck: string;
};
/** Saving sets `disabled` in `attrs` too. */
export declare const isLocked: (attrs: Attrs) => boolean;
