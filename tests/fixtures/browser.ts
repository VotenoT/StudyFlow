import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser';

export function fixtures() {
  return JSON.parse(readFileSync('.wrangler/e2e/data.json', 'utf8')) as {
    invitations: Record<string, string>;
    persist: string;
  };
}

export async function virtualAuthenticator(page: Page) {
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('WebAuthn.enable');
  const { authenticatorId } = await devtools.send('WebAuthn.addVirtualAuthenticator', { options: {
    protocol: 'ctap2', transport: 'usb', hasResidentKey: true, hasUserVerification: true,
    isUserVerified: true, automaticPresenceSimulation: true,
  } });
  return { devtools, authenticatorId };
}

export async function uiRegister(page: Page, label: string, displayName: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Tenho convite' }).click();
  await page.getByLabel('Nome fictício').fill(displayName);
  await page.getByLabel('Código do convite').fill(fixtures().invitations[label]!);
  await page.getByRole('button', { name: 'Cadastrar passkey' }).click();
  await expect(page.getByRole('heading', { name: `Olá, ${displayName}.` })).toBeVisible({ timeout: 15_000 });
}

export async function creationPayload(page: Page, label: string, displayName: string) {
  return page.evaluate(async ({ code, displayName }) => {
    const origin = '/api/v1';
    const start = await fetch(origin + '/auth/register/options', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invite: code, displayName }),
    });
    const json = await start.json() as { data: { flow: string; options: PublicKeyCredentialCreationOptionsJSON } };
    const options = PublicKeyCredential.parseCreationOptionsFromJSON(json.data.options);
    const credential = await navigator.credentials.create({ publicKey: options }) as PublicKeyCredential;
    return { flow: json.data.flow, credential: credential.toJSON() };
  }, { code: fixtures().invitations[label]!, displayName });
}

export async function browserRegister(page: Page, label: string, displayName: string) {
  const payload = await creationPayload(page, label, displayName);
  const end = await page.evaluate(async payload => {
    const result = await fetch('/api/v1/auth/register/verify', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    return result.status;
  }, payload);
  return { status: end, payload };
}

export async function assertionPayload(page: Page, path = '/auth/login/options') {
  return page.evaluate(async path => {
    const start = await fetch('/api/v1' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    });
    const json = await start.json() as { data: { flow: string; options: PublicKeyCredentialRequestOptionsJSON } };
    const options = PublicKeyCredential.parseRequestOptionsFromJSON(json.data.options);
    const credential = await navigator.credentials.get({ publicKey: options }) as PublicKeyCredential;
    return { flow: json.data.flow, credential: credential.toJSON() };
  }, path);
}
