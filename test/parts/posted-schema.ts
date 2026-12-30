import { Schema } from "effect"

export const Contact = Schema.Struct({
  name: Schema.NonEmptyString,
  email: Schema.String.check(Schema.isPattern(/^\S+@\S+$/, { message: "Enter an address with an @" })),
  message: Schema.String.check(Schema.isMinLength(10)),
  pin: Schema.RedactedFromValue(Schema.NonEmptyString)
})
