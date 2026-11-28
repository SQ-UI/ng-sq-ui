import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { InputComponent } from './input.component';

@Component({
  standalone: true,
  imports: [InputComponent],
  template: `<form>
    <sq-input name="username" autocomplete="username" inputmode="email"
      autocapitalize="none" enterkeyhint="next" readonly [(value)]="username"></sq-input>
    <sq-input name="password" type="password" [autocomplete]="autocomplete()"
      [minLength]="8" [maxLength]="64" [(value)]="password"></sq-input>
  </form>`,
})
class LoginFormHost {
  readonly username = signal('person@example.com');
  readonly password = signal('');
  readonly autocomplete = signal<string | null>('current-password');
}

describe('InputComponent', () => {
  let component: InputComponent;
  let fixture: ComponentFixture<InputComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InputComponent]
    })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(InputComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('leaves optional native attributes unset by default', () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    for (const name of ['autocomplete', 'inputmode', 'autocapitalize', 'enterkeyhint', 'minlength', 'maxlength', 'readonly']) {
      expect(input.hasAttribute(name)).toBe(false);
    }
  });

  it('supports native login hints, registration autofill and two-way values', async () => {
    const host = TestBed.createComponent(LoginFormHost);
    host.detectChanges();
    await host.whenStable();
    const username: HTMLInputElement = host.nativeElement.querySelector('sq-input[name="username"] input');
    const password: HTMLInputElement = host.nativeElement.querySelector('sq-input[name="password"] input');

    expect(username.name).toBe('username');
    expect(password.name).toBe('password');
    expect(username.autocomplete).toBe('username');
    expect(username.inputMode).toBe('email');
    expect(username.getAttribute('autocapitalize')).toBe('none');
    expect(username.getAttribute('enterkeyhint')).toBe('next');
    expect(username.readOnly).toBe(true);
    expect(username.disabled).toBe(false);
    expect(username.value).toBe('person@example.com');
    expect(password.type).toBe('password');
    expect(password.autocomplete).toBe('current-password');
    expect(password.minLength).toBe(8);
    expect(password.maxLength).toBe(64);

    host.componentInstance.autocomplete.set('new-password');
    host.detectChanges();
    expect(password.autocomplete).toBe('new-password');
    password.value = 'new password';
    password.dispatchEvent(new Event('input'));
    expect(host.componentInstance.password()).toBe('new password');
    const form: HTMLFormElement = host.nativeElement.querySelector('form');
    expect(new FormData(form).get('username')).toBe('person@example.com');
    expect(new FormData(form).get('password')).toBe('new password');

    host.componentInstance.autocomplete.set(null);
    host.detectChanges();
    expect(password.hasAttribute('autocomplete')).toBe(false);
  });

  it('updates and removes native hints and length limits without leaving stale constraints', () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    fixture.componentRef.setInput('autocomplete', 'section-signup username');
    fixture.componentRef.setInput('inputmode', 'numeric');
    fixture.componentRef.setInput('autocapitalize', 'none');
    fixture.componentRef.setInput('enterkeyhint', 'done');
    fixture.componentRef.setInput('minLength', 0);
    fixture.componentRef.setInput('maxLength', 6);
    fixture.detectChanges();

    expect(input.getAttribute('autocomplete')).toBe('section-signup username');
    expect(input.inputMode).toBe('numeric');
    expect(input.getAttribute('autocapitalize')).toBe('none');
    expect(input.getAttribute('enterkeyhint')).toBe('done');
    expect(input.minLength).toBe(0);
    expect(input.maxLength).toBe(6);

    for (const name of ['autocomplete', 'inputmode', 'autocapitalize', 'enterkeyhint']) {
      fixture.componentRef.setInput(name, null);
    }
    fixture.componentRef.setInput('minLength', undefined);
    fixture.componentRef.setInput('maxLength', undefined);
    fixture.detectChanges();

    for (const name of ['autocomplete', 'inputmode', 'autocapitalize', 'enterkeyhint', 'minlength', 'maxlength']) {
      expect(input.hasAttribute(name)).toBe(false);
    }
    expect(input.minLength).toBe(-1);
    expect(input.maxLength).toBe(-1);
  });

  it('accepts native readonly attribute syntax and restores editability', () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    fixture.componentRef.setInput('readonly', '');
    fixture.detectChanges();
    expect(input.readOnly).toBe(true);
    expect(input.disabled).toBe(false);

    fixture.componentRef.setInput('readonly', 'false');
    fixture.detectChanges();
    expect(input.readOnly).toBe(false);
    expect(input.hasAttribute('readonly')).toBe(false);
  });
});
