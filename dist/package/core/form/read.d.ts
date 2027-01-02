import { Result, Schema, SchemaAST as AST, type SchemaIssue } from "effect";
export interface Kind {
    /** From the property as declared to the value a form edits, as far as all its members share the way. */
    readonly steps: ReadonlyArray<AST.AST>;
    readonly optional: boolean;
    /** Which of the two it takes. The first is what an emptied field holds. */
    readonly nothing: ReadonlyArray<null | undefined>;
    readonly structs: ReadonlyArray<AST.Objects>;
    readonly list: AST.Arrays | undefined;
    readonly leaves: ReadonlyArray<ReadonlyArray<AST.AST>>;
    readonly isUnion: boolean;
}
export declare const endOf: (steps: ReadonlyArray<AST.AST>) => AST.AST;
export declare const membersOf: (steps: ReadonlyArray<AST.AST>) => ReadonlyArray<ReadonlyArray<AST.AST>>;
export declare const kindOf: (ast: AST.AST) => Kind;
/** What a schema says about a value. Nothing when it can't be asked here: it needs a service, or a filter throws. */
export declare const answerOf: (ast: AST.AST, value: unknown) => Result.Result<unknown, Schema.SchemaError> | undefined;
/** Whether a field needs an answer: nothing isn't one, and neither is an empty text or list the schema refuses. */
export declare const isRequired: (ast: AST.AST) => boolean;
export declare const valuesIn: (ast: AST.AST) => ReadonlyArray<AST.LiteralValue>;
export declare const valuesOf: ({ leaves }: Kind) => ReadonlyArray<AST.LiteralValue>;
/** The issues that only lead to one inside say nothing. */
export declare const annotationsOf: (issue: SchemaIssue.Issue) => unknown;
/** What is on the key describes this field, so it wins. */
export declare const noteOf: (steps: ReadonlyArray<AST.AST>, name: "title" | "format") => string | undefined;
export declare const fieldsOf: (ast: AST.Objects) => ReadonlyMap<string, AST.AST>;
export declare const tagsOf: (struct: AST.Objects) => ReadonlyArray<AST.LiteralValue>;
export declare const rowIn: ({ elements, rest }: AST.Arrays, index: number) => AST.AST | undefined;
/** Whether the first rows of a list differ from the others, as in a tuple with a rest. */
export declare const isMixed: ({ list }: Kind) => boolean;
export declare const isOwn: (ast: AST.AST, name: "Date" | "Redacted") => ast is AST.Declaration;
export declare const structsFor: ({ structs }: Kind, value: unknown) => ReadonlyArray<AST.Objects>;
/** One place for each branch that `draft` may be on. */
export declare const placesAt: (ast: AST.AST, path: string, draft: unknown) => ReadonlyArray<AST.AST>;
export declare const kindAt: (ast: AST.AST, path: string, draft: unknown) => Kind | undefined;
