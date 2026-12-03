import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { uiConfig } from './ui-config';

export interface DemoSession { name: string; email: string }
export const demoSessionKey = 'sq-ui-demo-session';
export const demoHome = () => uiConfig.basePath + '/' + uiConfig.pages.find(page => !['login', 'register'].includes(page.recipe))!.id;
export const demoLogin = () => uiConfig.basePath + '/' + uiConfig.pages.find(page => page.recipe === 'login')!.id;

/** Local demonstration state. It creates no account and authenticates no credentials. */
@Injectable({ providedIn: 'root' })
export class DemoAuthService {
  private readonly storage = (() => {
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    const document = inject(DOCUMENT);
    try { return browser ? document.defaultView?.sessionStorage : undefined; } catch { return undefined; }
  })();
  readonly session = signal<DemoSession | null>(this.read());

  private read(): DemoSession | null {
    try {
      const value = JSON.parse(this.storage?.getItem(demoSessionKey) ?? 'null');
      return value && typeof value.name === 'string' && typeof value.email === 'string' ? { name: value.name, email: value.email } : null;
    } catch { return null; }
  }
  enter(name: string, email: string): void {
    const session = { name: name.trim(), email: email.trim() };
    this.session.set(session);
    try { this.storage?.setItem(demoSessionKey, JSON.stringify(session)); } catch { /* Continue with an in-memory demo session. */ }
  }
  leave(): void {
    this.session.set(null);
    try { this.storage?.removeItem(demoSessionKey); } catch { /* Storage can be disabled. */ }
  }
}
export const demoGuard: CanActivateFn = (_route, state) => inject(DemoAuthService).session() ? true : inject(Router).createUrlTree([demoLogin()], { queryParams: { returnUrl: state.url } });
export const demoGuestGuard: CanActivateFn = () => inject(DemoAuthService).session() ? inject(Router).parseUrl(demoHome()) : true;
