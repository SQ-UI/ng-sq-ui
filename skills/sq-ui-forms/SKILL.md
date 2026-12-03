---
name: sq-ui-forms
description: Build typed ng-sq-ui forms with signal models, Signal Forms and validation feedback.
---

Read exact control APIs. Use `[(value)]` with writable signals, or `[formField]` from `@angular/forms/signals` for controls implementing the Signal Forms contract. Modern SQ controls do not provide the old formControlName/ngModel integration.

Define typed models, required/email/pattern rules and a submit flow. The pattern contract is `readonly RegExp[]`. Check whether a control models an option object, an array, a boolean or a date before binding it.

For `sq-input`, current APIs forward `autocomplete`, `inputmode`, `autocapitalize`, `enterkeyhint`, `minLength`, `maxLength` and `readonly` to the native input. Use `current-password` for sign in and `new-password` for registration. Inspect the requested version before using these inputs. Signal Forms readonly conditions use `readonly(path, { when: ... })`.

Associate labels and error text with the fields. Preserve values after an invalid submit, show success after a valid save and make cancellation leave data unchanged. Test model-to-view, view-to-model, touched, required, disabled and error recovery.
