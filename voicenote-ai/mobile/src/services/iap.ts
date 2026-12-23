import { Platform } from 'react-native';
import Purchases from 'react-native-purchases';

const RC_IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || '';
const RC_ANDROID_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || '';

let configured = false;

export async function initIap(appUserId?: string): Promise<boolean> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return false;
  if (configured) return true;
  const apiKey = Platform.OS === 'ios' ? RC_IOS_KEY : RC_ANDROID_KEY;
  if (!apiKey) return false;
  try {
    Purchases.configure({ apiKey, appUserID: appUserId || undefined });
    configured = true;
    return true;
  } catch {
    return false;
  }
}

export interface IapOutcome {
  ok: boolean;
  isPro: boolean;
  configured: boolean;
  error?: string;
}

export async function purchaseProPackage(
  cycle: 'yearly' | 'monthly',
  appUserId?: string
): Promise<IapOutcome> {
  const ready = await initIap(appUserId);
  if (!ready) {
    return {
      ok: false,
      isPro: false,
      configured: false,
      error:
        Platform.OS === 'ios'
          ? 'EXPO_PUBLIC_REVENUECAT_IOS_KEY not configured yet for App Store IAP.'
          : 'RevenueCat Android key not configured.',
    };
  }
  try {
    const offerings = await Purchases.getOfferings();
    const pkg =
      cycle === 'yearly'
        ? offerings.current?.annual || offerings.current?.availablePackages[0]
        : offerings.current?.monthly || offerings.current?.availablePackages[0];
    if (!pkg) {
      return {
        ok: false,
        isPro: false,
        configured: true,
        error: 'No subscription packages found in App Store Connect offering.',
      };
    }
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    const active = Boolean(customerInfo?.entitlements?.active?.pro);
    return { ok: active, isPro: active, configured: true };
  } catch (err) {
    const cancelled = Boolean((err as { userCancelled?: boolean })?.userCancelled);
    return {
      ok: false,
      isPro: false,
      configured: true,
      error: cancelled ? 'Purchase cancelled.' : err instanceof Error ? err.message : 'Purchase failed.',
    };
  }
}

export async function restoreProPurchases(appUserId?: string): Promise<IapOutcome> {
  const ready = await initIap(appUserId);
  if (!ready) {
    return {
      ok: false,
      isPro: false,
      configured: false,
      error: 'Store IAP not configured in this build.',
    };
  }
  try {
    const info = await Purchases.restorePurchases();
    const active = Boolean(info?.entitlements?.active?.pro);
    return {
      ok: true,
      isPro: active,
      configured: true,
      error: active ? undefined : 'No active Pro subscription found for this Apple/Google ID.',
    };
  } catch (err) {
    return {
      ok: false,
      isPro: false,
      configured: true,
      error: err instanceof Error ? err.message : 'Restore failed.',
    };
  }
}
