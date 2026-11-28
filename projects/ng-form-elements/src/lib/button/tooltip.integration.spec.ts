import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TooltipDirective } from '@sq-ui/ng-sq-common';
import { ButtonComponent } from './button.component';

@Component({
  standalone: true,
  imports: [ButtonComponent, TooltipDirective],
  template: `<sq-button sqTooltip="Save changes" [attr.aria-label]="label()"
    [attr.aria-describedby]="description()">Save</sq-button>`,
})
class TooltipButtonHost {
  label = signal('Save changes');
  description = signal<string | null>(null);
}

describe('sq-button with TooltipDirective', () => {
  it('describes the focused native button and removes the description on blur', () => {
    const fixture = TestBed.createComponent(TooltipButtonHost);
    fixture.detectChanges();
    const host = fixture.nativeElement.querySelector('sq-button') as HTMLElement;
    const button = host.querySelector('button')!;
    button.focus();
    const tooltip = document.querySelector<HTMLElement>('[role="tooltip"]')!;
    expect(tooltip).not.toBeNull();
    expect(button.getAttribute('aria-describedby')).toBe(tooltip.id);
    expect(host.hasAttribute('aria-describedby')).toBe(false);
    button.blur();
    expect(button.hasAttribute('aria-describedby')).toBe(false);
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    fixture.destroy();
  });

  it('preserves forwarded descriptions and the tooltip while other ARIA attributes change', async () => {
    const fixture = TestBed.createComponent(TooltipButtonHost);
    fixture.componentInstance.description.set('save-help');
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    button.focus();
    const tooltip = document.querySelector<HTMLElement>('[role="tooltip"]')!;
    expect(button.getAttribute('aria-describedby')?.split(/\s+/)).toEqual(['save-help', tooltip.id]);

    fixture.componentInstance.label.set('Save document');
    fixture.detectChanges();
    await Promise.resolve();
    expect(button.getAttribute('aria-label')).toBe('Save document');
    expect(button.getAttribute('aria-describedby')?.split(/\s+/)).toEqual(['save-help', tooltip.id]);

    button.blur();
    expect(button.getAttribute('aria-describedby')).toBe('save-help');
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    fixture.destroy();
  });
});
