interface PublishedRule {
    readonly meta?: {
        readonly messages?: Readonly<Record<string, string>>;
    };
}
interface PublishedPlugin {
    readonly meta: {
        readonly name: string;
    };
    readonly rules: Readonly<Record<string, PublishedRule>>;
}
declare const plugin: PublishedPlugin;
export default plugin;
