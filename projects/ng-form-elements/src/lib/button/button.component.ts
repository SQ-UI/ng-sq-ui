import {
  AfterViewInit, Component, ViewEncapsulation, ChangeDetectionStrategy,
  ElementRef, OnDestroy, Renderer2, input, computed, inject, viewChild,
} from '@angular/core';

export enum ButtonTypes {
  Button = 'button',
  Submit = 'submit',
  Reset = 'reset'
}

export type ButtonAppearance = 'primary' | 'secondary' | 'neutral';
export type ButtonTone = 'brand' | 'ok' | 'warning' | 'critical';
export type ButtonSize = 's' | 'm' | 'l' | 'xl';

@Component({
  selector: 'sq-button',
  standalone: true,
  templateUrl: './button.component.html',
  styleUrls: ['./button.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ButtonComponent implements AfterViewInit, OnDestroy {
  type = input<ButtonTypes | string>(ButtonTypes.Button);
  disabled = input<boolean>(false);
  appearance = input<ButtonAppearance>('primary');
  tone = input<ButtonTone>('brand');
  size = input<ButtonSize>('m');

  validatedType = computed(() => {
    const t = this.type();
    return Object.values(ButtonTypes).includes(t as ButtonTypes) ? t : ButtonTypes.Button;
  });

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');
  private readonly renderer = inject(Renderer2);
  private ariaObserver?: MutationObserver;

  /** Focus the native button, preserving its disabled and keyboard behavior. */
  focus(options?: FocusOptions): void {
    this.button().nativeElement.focus(options);
  }

  ngAfterViewInit(): void {
    for (const { name } of this.host.attributes) {
      this.forwardAriaAttribute(name);
    }

    // Attribute bindings can change without checking this OnPush component's view.
    if (typeof MutationObserver !== 'undefined') {
      this.ariaObserver = new MutationObserver(mutations => {
        for (const { attributeName } of mutations) {
          if (attributeName) this.forwardAriaAttribute(attributeName);
        }
      });
      this.ariaObserver.observe(this.host, { attributes: true });
    }
  }

  ngOnDestroy(): void {
    this.ariaObserver?.disconnect();
  }

  private forwardAriaAttribute(name: string): void {
    if (!name.startsWith('aria-')) return;
    const button = this.button().nativeElement;
    const value = this.host.getAttribute(name);
    if (value === null) {
      this.renderer.removeAttribute(button, name);
    } else {
      this.renderer.setAttribute(button, name, value);
    }
  }
}
