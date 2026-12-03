import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';

import { ButtonComponent } from './button.component';

@Component({
  standalone: true,
  imports: [ButtonComponent],
  template: `<form (submit)="$event.preventDefault(); submitted = true">
    <sq-button type="submit" [disabled]="disabled">Continue</sq-button>
  </form>`,
})
class ButtonFormHost {
  submitted = false;
  disabled = false;
}

@Component({
  standalone: true,
  imports: [ButtonComponent],
  template: `<sq-button aria-label="Mute audio" aria-labelledby="mute-label" aria-describedby="mute-help"
    aria-controls="audio-player" aria-haspopup="menu" aria-keyshortcuts="M">
    <span aria-hidden="true">volume_off</span>
  </sq-button>`,
})
class IconButtonHost {}

@Component({
  standalone: true,
  imports: [ButtonComponent],
  template: `<sq-button [attr.aria-label]="label()" [attr.aria-pressed]="pressed()"
    [attr.aria-expanded]="expanded()" [attr.aria-controls]="controls()">Toggle</sq-button>`,
})
class ToggleButtonHost {
  label = signal<string | null>('Show options');
  pressed = signal<boolean | 'mixed' | null>(false);
  expanded = signal<boolean | null>(false);
  controls = signal<string | null>('options');
}

describe('ButtonComponent', () => {
  let component: ButtonComponent;
  let fixture: ComponentFixture<ButtonComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ButtonComponent]
    })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ButtonComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('focuses its native button and respects the native disabled state', () => {
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    component.focus({ preventScroll: true });
    expect(document.activeElement).toBe(button);
    button.blur();
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    component.focus();
    expect(document.activeElement).not.toBe(button);
  });

  it('forwards static ARIA attributes to the native button without copying projected attributes', () => {
    const host = TestBed.createComponent(IconButtonHost);
    host.detectChanges();
    const button: HTMLButtonElement = host.nativeElement.querySelector('button');

    expect(button.getAttribute('aria-label')).toBe('Mute audio');
    expect(button.getAttribute('aria-labelledby')).toBe('mute-label');
    expect(button.getAttribute('aria-describedby')).toBe('mute-help');
    expect(button.getAttribute('aria-controls')).toBe('audio-player');
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.getAttribute('aria-keyshortcuts')).toBe('M');
    expect(button.hasAttribute('aria-hidden')).toBe(false);
  });

  it('keeps bound ARIA attributes in sync, including false, mixed and removed values', async () => {
    const host = TestBed.createComponent(ToggleButtonHost);
    host.detectChanges();
    const button: HTMLButtonElement = host.nativeElement.querySelector('button');

    expect(button.getAttribute('aria-label')).toBe('Show options');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.getAttribute('aria-controls')).toBe('options');

    host.componentInstance.label.set('Hide options');
    host.componentInstance.pressed.set(true);
    host.componentInstance.expanded.set(true);
    host.componentInstance.controls.set('other-options');
    host.detectChanges();
    await Promise.resolve();

    expect(button.getAttribute('aria-label')).toBe('Hide options');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.getAttribute('aria-controls')).toBe('other-options');

    host.componentInstance.pressed.set('mixed');
    host.detectChanges();
    await Promise.resolve();
    expect(button.getAttribute('aria-pressed')).toBe('mixed');

    host.componentInstance.label.set(null);
    host.componentInstance.pressed.set(null);
    host.componentInstance.expanded.set(null);
    host.componentInstance.controls.set(null);
    host.detectChanges();
    await Promise.resolve();

    expect(button.hasAttribute('aria-label')).toBe(false);
    expect(button.hasAttribute('aria-pressed')).toBe(false);
    expect(button.hasAttribute('aria-expanded')).toBe(false);
    expect(button.hasAttribute('aria-controls')).toBe(false);
  });

  it('forwards newly added ARIA attributes without copying unrelated host attributes', async () => {
    const host: HTMLElement = fixture.nativeElement;
    const button: HTMLButtonElement = host.querySelector('button')!;
    host.setAttribute('aria-description', 'Additional button context');
    host.setAttribute('aria-busy', 'false');
    host.setAttribute('id', 'button-host');
    host.setAttribute('data-custom', 'host-only');
    await Promise.resolve();

    expect(button.getAttribute('aria-description')).toBe('Additional button context');
    expect(button.getAttribute('aria-busy')).toBe('false');
    expect(button.hasAttribute('id')).toBe(false);
    expect(button.hasAttribute('data-custom')).toBe(false);

    host.removeAttribute('aria-description');
    await Promise.resolve();
    expect(button.hasAttribute('aria-description')).toBe(false);
  });

  it('stops forwarding ARIA attributes when destroyed, including pending changes', async () => {
    const host: HTMLElement = fixture.nativeElement;
    const button: HTMLButtonElement = host.querySelector('button')!;
    host.setAttribute('aria-label', 'Original label');
    await Promise.resolve();

    host.setAttribute('aria-label', 'Pending label');
    fixture.destroy();
    await Promise.resolve();
    expect(button.getAttribute('aria-label')).toBe('Original label');

    host.setAttribute('aria-label', 'Changed after destruction');
    await Promise.resolve();
    expect(button.getAttribute('aria-label')).toBe('Original label');
  });

  it('forwards initial ARIA attributes when MutationObserver is unavailable', () => {
    vi.stubGlobal('MutationObserver', undefined);
    try {
      const host = TestBed.createComponent(IconButtonHost);
      host.detectChanges();
      const button: HTMLButtonElement = host.nativeElement.querySelector('button');
      expect(button.getAttribute('aria-label')).toBe('Mute audio');
      expect(button.getAttribute('aria-describedby')).toBe('mute-help');
      host.destroy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps projected text, native submission and disabled behavior', () => {
    const host = TestBed.createComponent(ButtonFormHost);
    host.detectChanges();
    const button: HTMLButtonElement = host.nativeElement.querySelector('button');
    expect(button.textContent?.trim()).toBe('Continue');
    button.click();
    expect(host.componentInstance.submitted).toBe(true);
    host.componentInstance.submitted = false;
    host.componentInstance.disabled = true;
    host.detectChanges();
    button.click();
    expect(host.componentInstance.submitted).toBe(false);
  });

  it('falls back to a native button for an unknown type', () => {
    fixture.componentRef.setInput('type', 'primary');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button').type).toBe('button');
  });

  it('updates presentation inputs without changing native button behavior', () => {
    fixture.componentRef.setInput('appearance', 'secondary');
    fixture.componentRef.setInput('tone', 'critical');
    fixture.componentRef.setInput('size', 'xl');
    fixture.componentRef.setInput('type', 'reset');
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button.classList.contains('sq-button-secondary')).toBe(true);
    expect(button.dataset.tone).toBe('critical');
    expect(button.dataset.size).toBe('xl');
    expect(button.type).toBe('reset');
    expect(button.disabled).toBe(false);
    fixture.componentRef.setInput('appearance', 'neutral');
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    expect(button.classList.contains('sq-button-secondary')).toBe(false);
    expect(button.classList.contains('sq-button-neutral')).toBe(true);
    expect(button.disabled).toBe(true);
  });
});
