import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InputComponent } from './input.component';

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

  it('forwards native form hints, length constraints, name and readonly state', async () => {
    for (const [name, value] of Object.entries({ name: 'password', type: 'password', autocomplete: 'current-password', inputmode: 'text', autocapitalize: 'none', enterkeyhint: 'go', minLength: 8, maxLength: 64, readonly: true })) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    await fixture.whenStable();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    expect(input.name).toBe('password');
    expect(input.autocomplete).toBe('current-password');
    expect(input.getAttribute('inputmode')).toBe('text');
    expect(input.getAttribute('autocapitalize')).toBe('none');
    expect(input.getAttribute('enterkeyhint')).toBe('go');
    expect(input.minLength).toBe(8);
    expect(input.maxLength).toBe(64);
    expect(input.readOnly).toBe(true);
    fixture.componentRef.setInput('autocomplete', 'new-password');
    fixture.componentRef.setInput('readonly', false);
    fixture.componentRef.setInput('minLength', undefined);
    fixture.componentRef.setInput('maxLength', undefined);
    fixture.detectChanges();
    expect(input.autocomplete).toBe('new-password');
    expect(input.readOnly).toBe(false);
    expect(input.hasAttribute('minlength')).toBe(false);
    expect(input.hasAttribute('maxlength')).toBe(false);
  });
});
