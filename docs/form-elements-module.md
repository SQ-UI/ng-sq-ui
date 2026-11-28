# FormElementsModule

For global stylesheet imports, font setup, size customization and migration effects, see [Styling and migration](styling.md). The repository gallery at [component playground](https://sq-ui.dev/#/preview) includes default and custom-template controls, helper/error recovery and inherited theme examples.

> Applies to **3.x** (Angular 22).

For standalone display pills with optional removal, see [Chips](chips.md).

Every control in this page is standalone, has no `ControlValueAccessor`, and is bound with a two-way
`value` model:

```html
<sq-input controlLabel="Name" [(value)]="name"></sq-input>
```

or with Angular Signal Forms through the `[formField]` directive:

```html
<sq-input controlLabel="Name" [formField]="profileForm.name"></sq-input>
```

[Open the interactive demo](https://sq-ui.dev/#/sq-ui) · [Standalone code examples](examples.md)

<div class="docs-preview" data-demo-preview="forms">
  <div class="docs-preview-toolbar"><span>Live preview</span><a href="https://sq-ui.dev/#/embed/forms" target="_blank" rel="noopener">Open example ↗</a></div>
  <iframe src="https://sq-ui.dev/#/embed/forms" title="Form controls interactive preview" loading="lazy" height="560"></iframe>
</div>

!> Available in [@sq-ui/ng-sq-ui](https://www.npmjs.com/package/@sq-ui/ng-sq-ui) and [@sq-ui/ng-form-elements](https://www.npmjs.com/package/@sq-ui/ng-form-elements)

## The shared form field contract

All the controls below declare the same inputs (enforced by the `SqFormFieldSignals` interface, see
CommonModule) and additionally expose a `touch` output that `[formField]` uses to mark the field as
touched. Only the control-specific properties are repeated in each section.

| Input | Type | Default | Notes |
|---|---|---|---|
| `name` | `string` | generated | `sq-form-control-<n>`, unique per instance |
| `controlId` | `string` | generated | id of the native control; `<label for>` uses it |
| `controlLabel` | `string` | `''` | label text; hidden when empty |
| `controlPlaceholder` | `string` | `''` | placeholder of the native control |
| `required` | `boolean` | `false` | marks the native control as required |
| `pattern` | `readonly RegExp[]` | `[]` | serialised into the native `pattern` attribute |
| `disabled` | `boolean` | `false` | disables the native control |
| `touch` | `output<void>` | — | fires when the user leaves the control |

## Field presentation

`sq-input`, `sq-textarea`, `sq-dropdown`, `sq-tags-input` and `sq-typeahead` also accept
optional `helpText` and `errorText` strings (default `''`). A nonempty error replaces the helper,
sets `aria-invalid`, and is linked through `aria-describedby`. Clearing it restores the helper.
Messages are supplied by the caller; they are not inferred automatically from validation state.

See the [form style migration guide](style-migration/phase-3-form-controls.md) for supported
appearances, examples, compatibility notes and remaining design variants.

## sq-input

A thin wrapper over the native `input` element.

```html
<sq-input
  controlLabel="Test Label*"
  controlPlaceholder="Test placeholder"
  [pattern]="[/^\d+$/]"
  [(value)]="name">
</sq-input>
```

### Control-specific properties

- **`type`** (`input<string>`): the native input type (`text`, `email`, `password`, …). Defaults to
  `'text'`.
- **`value`** (`model<string>`): the two-way value. Defaults to `''`.

The following inputs are applied to the inner native `input` and update when their bindings change:

| Input | Type | Default | Native behavior |
|---|---|---|---|
| `autocomplete` | `string \| null` | `null` | Autofill hints such as `username`, `current-password`, `new-password` or `one-time-code`; token lists are preserved |
| `inputmode` | `string \| null` | `null` | Keyboard hint such as `email`, `tel`, `numeric` or `decimal` |
| `autocapitalize` | `string \| null` | `null` | Capitalization hint, for example `none` for usernames |
| `enterkeyhint` | `string \| null` | `null` | Enter-key hint such as `next`, `done` or `send` |
| `minLength` | `number \| undefined` | `undefined` | Native `minlength` constraint |
| `maxLength` | `number \| undefined` | `undefined` | Native `maxlength` constraint |
| `readonly` | `boolean` | `false` | Prevents editing while keeping the input enabled; accepts bare `readonly` or `[readonly]="locked"` |

Optional attributes are omitted until configured. Set string hints to `null` or length limits to
`undefined` to remove them. With `[formField]`, the form schema also supplies `minLength`,
`maxLength` and `readonly`.

Use different autocomplete hints for login and registration passwords:

```html
<!-- Login -->
<sq-input type="password" name="password" controlLabel="Password"
  autocomplete="current-password" [(value)]="password"></sq-input>

<!-- Registration -->
<sq-input type="password" name="newPassword" controlLabel="Create password"
  autocomplete="new-password" [minLength]="12" [maxLength]="128"
  [(value)]="newPassword"></sq-input>
```

## sq-textarea

A content-editable wrapper that keeps its height, so it grows with the content instead of scrolling.

```html
<sq-textarea
  controlLabel="Notes"
  controlPlaceholder="Type something in..."
  [minHeight]="120"
  [(value)]="notes">
</sq-textarea>
```

### Control-specific properties

- **`minHeight`** (`input<number>`): minimum height in pixels. Defaults to `100`.
- **`value`** (`model<string>`): the two-way value. Defaults to `''`.

### Control-specific methods

- **`focusOnArea()`**: focuses the editable area.

## sq-button

A thin wrapper over the native `button` element.

```html
<sq-button type="submit" [disabled]="!profileForm().valid()">Submit</sq-button>
```

### Control-specific properties

- **`type`** (`input<ButtonTypes | string>`): `'button'` (default), `'submit'` or `'reset'`. Anything
  else falls back to `'button'`.
- **`disabled`** (`input<boolean>`): disables the button. Defaults to `false`.
- **`appearance`** (`input<ButtonAppearance>`): `'primary'` (default), `'secondary'` (outlined) or
  legacy `'neutral'` (subtle fill). `ButtonAppearance` is exported as a TypeScript type; `type` above still
  controls native button/submit/reset behavior.
- **`tone`** (`input<ButtonTone>`): `'brand'` (default), `'ok'`, `'warning'` or `'critical'`.
- **`size`** (`input<ButtonSize>`): `'s'`, `'m'` (default), `'l'` or `'xl'`; heights 24/32/40/56px.
  XL uses Space Grotesk semibold 24/40. `ButtonTone` and `ButtonSize` are exported types.

```html
<sq-button size="xl" tone="ok">Confirm</sq-button>
<sq-button size="xl" appearance="secondary" tone="critical">Reject</sq-button>
```

Enabled buttons use the black hover state. Disabled primary has gray fill and white text;
disabled secondary has gray text/outline on a subtle surface. See [Styling](styling.md)
for tokens, custom padding and the compatibility appearance.

`ButtonTypes` is exported for use in code:

```typescript
enum ButtonTypes {
  Button = 'button',
  Submit = 'submit',
  Reset = 'reset',
}
```

## sq-form-group

A labelled container for related controls, such as a radio group. Its label sits above the projected controls.

```html
<sq-form-group groupLabel="Shipping method">
  <sq-radiobutton name="group1" radioValue="standard" [(value)]="shipping"></sq-radiobutton>
  <sq-radiobutton name="group1" radioValue="express" [(value)]="shipping"></sq-radiobutton>
</sq-form-group>
```

### Control-specific properties

- **`groupLabel`** (`input<string>`): the label of the group. Defaults to `''`.

## sq-checkbox

A wrapper over the native `input[type="checkbox"]`.

```html
<sq-checkbox controlLabel="Accept the terms" [(value)]="accepted"></sq-checkbox>
```

With a custom label template:

```html
<sq-checkbox [(value)]="accepted">
  <ng-template sq-checkbox-label let-isSelected="isSelected">
    @if (!isSelected) {
      <span>Not selected</span>
    } @else {
      <span>Selected</span>
    }
  </ng-template>
</sq-checkbox>
```

### Control-specific properties

- **`value`** (`model<boolean>`): the two-way value. Defaults to `false`.
- **`isSelected`** (`boolean`, read-only): `!!value()`.

### Control-specific outputs

- **`isSelectedChange`** (`output<boolean>`): the new state after a toggle.

### Control-specific methods

- **`toggleCheckboxSelection()`**: flips `value` and emits `isSelectedChange`.

## sq-radiobutton

A radio button bound to a group through a shared `name`. Only one radio per group stays selected: the
component broadcasts a `sqRadio:selected` event and its siblings in the same group clear themselves.

```html
<sq-radiobutton name="group1" radioValue="value1" [(value)]="radioGroupValue"></sq-radiobutton>
<sq-radiobutton name="group1" radioValue="value2" [(value)]="radioGroupValue"></sq-radiobutton>
```

```typescript
readonly radioGroupValue = signal<string>('value1');   // RadiobuttonComponent<string>
```

With a custom label template:

```html
<sq-radiobutton name="group1" radioValue="value2" [(value)]="radioGroupValue">
  <ng-template sq-radio-label let-isSelected="isSelected">
    <span>Custom Radio Label</span>
  </ng-template>
</sq-radiobutton>
```

### Control-specific properties

- **`value`** (`model<TValue | null>`): the two-way value of the **group**; `TValue` is inferred from
  the binding. Defaults to `null`.
- **`radioValue`** (`input<unknown>`): the value this radio represents. Compared with the group value
  (`Object.is`) to decide the selected state.
- **`isSelected`** (`boolean`, read-only): `Object.is(value(), radioValue())`.

### Control-specific outputs

- **`isSelectedChange`** (`output<boolean>`): `true` when this radio got selected, `false` when a
  sibling took the selection.

### Control-specific methods

- **`selectRadio()`**: selects this radio (sets `value` to `radioValue` and emits the group event).

## sq-dropdown

An options list rendered in a popover, with three optional template slots.

```html
<sq-dropdown controlLabel="Country" [options]="countries" [(value)]="country"></sq-dropdown>
```

```typescript
readonly countries: LabelValuePair[] = [
  { label: 'Bulgaria', value: 'bg' },
  { label: 'Germany', value: 'de' },
];
readonly country = signal<LabelValuePair | null>(null);
```

With templates:

```html
<sq-dropdown [options]="countries" [(value)]="country">
  <ng-template sq-dropdown-selected-option let-option="value">{{ option?.label }}</ng-template>
  <ng-template sq-dropdown-option let-option="option">{{ option.label }}</ng-template>
  <ng-template sq-dropdown-chevron>
    <span class="caret">▾</span>
  </ng-template>
</sq-dropdown>
```

### Control-specific properties

- **`options`** (`input<DropdownOption[]>`): the options. Defaults to `[]`. `DropdownOption<TValue>`
  extends `LabelValuePair<TValue>` with optional `disabled`; existing pair arrays remain compatible.
- **`size`** (`input<DropdownSize>`): `'s'` (default), `'m'` or `'l'`; trigger heights 32/40/48px,
  text sizes 14/16/24px. `DropdownSize` and `DropdownOption` are exported types.
- **`value`** (`model<LabelValuePair | null>`): the selected pair. Defaults to `null`.

### Control-specific outputs

- **`onSelectItem`** (`output<LabelValuePair>`): the newly selected pair.

### Control-specific methods

- **`selectOption(option)`**: copies the enabled option into the model, emits the original option and
  closes the list. Disabled controls/options ignore selection. Keyboard navigation skips disabled items
  and scrolls the active row into view. See [Dropdown styling](styling.md#dropdowns) for menu states.

## sq-tags-input

A chip input: the value **is** the array of tags. Space, <kbd>Enter</kbd> or <kbd>,</kbd> commit the
current text, <kbd>Backspace</kbd> on an empty field removes the last tag.

```html
<sq-tags-input
  controlLabel="Tags"
  controlPlaceholder="Type and press Enter"
  [(value)]="tags">
</sq-tags-input>
```

```typescript
readonly tags = signal<string[]>(['tag1']);
```

With a custom tag template:

```html
<sq-tags-input [(value)]="tags">
  <ng-template sq-tag let-tag="tag">
    <strong>#{{ tag }}</strong>
  </ng-template>
</sq-tags-input>
```

### Control-specific properties

- **`value`** (`model<string[]>`): the tags. Defaults to `[]`.
- **`size`** (`input<TagsInputSize>`): `'s'` (default), `'m'` or `'l'`; minimum field heights
  32/40/48px and pill heights 24/32/40px. `TagsInputSize` is exported as a type.
- **`newTagName`** (`string`): the text of the tag being typed (plain property, bound with
  `[(ngModel)]` internally).

### Control-specific methods

- **`onUserInput($event)`**: keyboard handler that commits/removes tags.
- **`removeTag(tag)`**: removes a tag from the value.

## sq-typeahead

An autocomplete with debounced search, single or multi selection, and two template slots.

```html
<sq-typeahead
  controlLabel="Assignee"
  controlPlaceholder="Search people…"
  [searchResults]="results()"
  displayProp="name"
  [delay]="300"
  [multiple]="true"
  [(value)]="selected"
  (onUserInputEnd)="search($event)">
</sq-typeahead>
```

```typescript
readonly results = signal<{ name: string }[]>([]);
readonly selected = signal<LabelValuePair[]>([]);
```

The component does not fetch anything: it emits the debounced query through `onUserInputEnd` and
renders whatever you put in `[searchResults]`. Strings, numbers and objects are all accepted —
`displayProp` names the object key used as the label, and without it the objects are expected to
already look like `{ label, value }` pairs.

With templates:

```html
<sq-typeahead [searchResults]="results()" [(value)]="selected">
  <ng-template sq-typeahead-option let-option="option">{{ option.label }}</ng-template>
  <ng-template sq-typeahead-selected-option let-option="item">{{ option.label }}</ng-template>
</sq-typeahead>
```

### Control-specific properties

- **`searchResults`** (`input<readonly unknown[]>`): the raw results for the current query. Defaults to
  `[]`.
- **`multiple`** (`input<boolean>`): allows more than one selected item. Defaults to `false`.
- **`size`** (`input<TypeaheadSize>`): multiselect presentation `'s'` (default), `'m'` or `'l'`;
  minimum heights 32/40/48px, text 14/16/24px and pills 24/32/40px. Single search keeps its legacy sizing.
- **`TypeaheadOption<TValue>`**: exported pair type with optional `disabled`; menu choices can be
  toggled by checkbox, except disabled rows. Selected values retain the `LabelValuePair[]` model.
- **`delay`** (`input<number>`): debounce in milliseconds before `onUserInputEnd` fires. Defaults to
  `500`.
- **`displayProp`** (`input<string>`): object key used as the label. Empty means "the objects are
  already pairs". Defaults to `''`.
- **`hideSearchIcon`** (`input<boolean>`): hides the magnifier icon. Defaults to `false`.
- **`value`** (`model<LabelValuePair[]>`): the selection. Defaults to `[]`.

### Control-specific outputs

- **`onUserInputEnd`** (`output<string>`): the debounced query.

### Control-specific methods

- **`selectSearchResult(result)`**: selects an enabled option; multiple mode toggles an already
  selected option by its value. Arrow keys skip disabled rows and Enter selects/toggles.
- **`removeSearchResult(choice)`**: removes a selected chip.
- **`onSearchInput($event)`**: input handler (updates the query signal and schedules the debounce).
- **`onClickOutsideComponent()`** / **`turnClickOutsideListenerOn()`**: close the popup / arm the
  outside-click listener.

## Template directives

| Directive | Selector | Context |
|---|---|---|
| `SqCheckboxLabelTemplateDirective` | `[sq-checkbox-label]` | `let-isSelected="isSelected"` |
| `SqRadiobuttonLabelTemplateDirective` | `[sq-radio-label]` | `let-isSelected="isSelected"` |
| `SqDropdownOptionTemplateDirective` | `[sq-dropdown-option]` | `let-option` |
| `SqDropdownSelectedOptionTemplateDirective` | `[sq-dropdown-selected-option]` | `let-option` |
| `SqDropdownChevronTemplateDirective` | `[sq-dropdown-chevron]` | — |
| `SqTagTemplateDirective` | `[sq-tag]` | `let-tag` |
| `SqTypeaheadOptionTemplateDirective` | `[sq-typeahead-option]` | `let-option` |
| `SqTypeaheadSelectedOptionTemplateDirective` | `[sq-typeahead-selected-option]` | `let-option` |

## Reactive and Signal Forms

- `[(value)]` on a signal (`signal<T>`) is the simplest two-way binding and needs no form module.
- `[formField]="myForm.field"` from `@angular/forms/signals` binds the same components; the shared
  contract (`value` model, `disabled`/`required`/`pattern`, `touch`) is what makes it work.
- `[(ngModel)]` and `formControlName` are **not** supported in 3.x — the controls no longer implement
  `ControlValueAccessor`. If you are migrating a template-driven or reactive form, see *Migrating
  2.x → 3.x* in the README.
