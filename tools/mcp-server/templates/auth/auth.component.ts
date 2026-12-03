import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonComponent, CardComponent, InputComponent } from '@sq-ui/ng-sq-ui';
import { DemoAuthService, demoHome } from './demo-auth.service';
import { labels, uiConfig } from './ui-config';

@Component({ selector: 'app-demo-auth', imports: [ButtonComponent, CardComponent, InputComponent, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './auth.component.html' })
export class AuthComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(DemoAuthService);
  readonly text = labels;
  readonly registration = this.route.snapshot.data['recipe'] === 'register';
  readonly alternate = uiConfig.basePath + '/' + uiConfig.pages.find(page => page.recipe === (this.registration ? 'login' : 'register'))!.id;
  readonly name = signal('');
  readonly email = signal('');
  readonly password = signal('');
  readonly confirmation = signal('');
  readonly submitted = signal(false);
  readonly emailValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email().trim()));
  readonly valid = computed(() => this.emailValid() && this.password().length >= 8 && (!this.registration || (!!this.name().trim() && this.password() === this.confirmation())));

  submit(event: Event): void {
    event.preventDefault(); this.submitted.set(true);
    if (!this.valid()) return;
    this.auth.enter(this.registration ? this.name() : this.email().split('@')[0], this.email());
    // Passwords are transient form values, never credentials or persisted demo data.
    this.password.set(''); this.confirmation.set('');
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    const protectedPaths = uiConfig.pages.filter(page => !['login', 'register'].includes(page.recipe)).map(page => uiConfig.basePath + '/' + page.id);
    const destination = returnUrl && !returnUrl.startsWith('//') && protectedPaths.some(path => returnUrl === path || returnUrl.startsWith(path + '/')) ? returnUrl : demoHome();
    void this.router.navigateByUrl(destination);
  }
}
