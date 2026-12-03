import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ButtonComponent } from '@sq-ui/ng-sq-ui';
import { ThemeService } from './theme.service';
import { uiConfig, labels } from './ui-config';
/* demo-auth-import */

@Component({
  selector: 'app-root', standalone: true, changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ButtonComponent], templateUrl: './app.component.html',
  host: { '(document:keydown.escape)': 'closeMenu()' }
})
export class AppComponent {
  readonly config = uiConfig;
  readonly text = labels;
  readonly theme = inject(ThemeService);
  readonly expanded = signal(false);
  /* demo-auth-actions */
  private readonly menuButton = viewChild<ButtonComponent>('menuButton');
  closeMenu(): void { if (this.expanded()) { this.expanded.set(false); this.menuButton()?.focus(); } }
}
