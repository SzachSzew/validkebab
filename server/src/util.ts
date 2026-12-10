import * as v from 'valibot';

export const PASSWORD = v.pipe(
    v.string(),
    v.minLength(8, 'Your password is too short.'),
    v.regex(/[a-z]/, 'Your password must contain a lowercase letter.'),
    v.regex(/[A-Z]/, 'Your password must contain a uppercase letter.'),
    v.regex(/[0-9]/, 'Your password must contain a number.')
);

export const EMAIL = v.pipe(v.string(), v.nonEmpty(), v.email());

export const NAME = v.pipe(
    v.string(),
    v.minLength(3, 'Name must be at least 3 characters'),
    v.maxLength(255, 'Name is too long.'),
);

export const PRICE = v.pipe(
    v.number(),
    v.integer('cena w groszach'),
    v.minValue(1),
);

export const IMAGE = v.nullable(
  v.pipe(
    v.string(),
    v.maxLength(1024)
  )
);



