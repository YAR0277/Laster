// Sign-in pieces shared by the Customer and Driver apps: the password field
// with show/hide, the account icon shown top-right on every page, and the
// sign-in screen (ported from the shared design's AuthScreen).
import { Ionicons } from '@expo/vector-icons';
import type { SupabaseClient } from '@supabase/supabase-js';
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';

import { Logo, type LogoApp } from './brand';
import { Button, Field, H1, Notice, Row, Screen, T } from './components';
import { colors, radius } from './theme';

// ---------- Password field ----------
/** A password input with an eye button to show or hide what was typed. */
export function PasswordField({ label, hint, ...props }: Omit<TextInputProps, 'secureTextEntry'> & { label: string; hint?: string }) {
  const [shown, setShown] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.4 }}>{label}</Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.line,
          borderRadius: radius.md,
        }}
      >
        <TextInput
          placeholderTextColor={colors.faint}
          autoCapitalize="none"
          autoCorrect={false}
          {...props}
          secureTextEntry={!shown}
          style={{ flex: 1, paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, color: colors.ink }}
        />
        <Pressable
          onPress={() => setShown((s) => !s)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={shown ? 'Hide password' : 'Show password'}
          style={{ paddingHorizontal: 14, paddingVertical: 10 }}
        >
          <Ionicons name={shown ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.muted} />
        </Pressable>
      </View>
      {hint ? <T small muted>{hint}</T> : null}
    </View>
  );
}

// ---------- Account icon ----------
/**
 * The small account icon shown top-right on every page: charcoal with the
 * user's first name underneath when signed in, grey when signed out.
 */
export function AccountButton({ name, signedIn, onPress }: { name?: string | null; signedIn: boolean; onPress?: () => void }) {
  const first = name?.trim().split(/\s+/)[0];
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={signedIn ? `Account${first ? `, signed in as ${first}` : ''}` : 'Not signed in'}
      style={({ pressed }) => ({ alignItems: 'center', maxWidth: 96, opacity: pressed ? 0.6 : 1 })}
    >
      <Ionicons name={signedIn ? 'person-circle' : 'person-circle-outline'} size={30} color={signedIn ? colors.charcoal : colors.faint} />
      {signedIn && first ? (
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.ink, marginTop: -2 }} numberOfLines={1}>
          {first}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** A page title with the account icon on the right. */
export function TitleRow({ children, account }: { children: React.ReactNode; account: React.ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 8 }}>
      <View style={{ flex: 1 }}>{children}</View>
      {account}
    </Row>
  );
}

// ---------- Sign-in screen ----------
type Mode = 'signin' | 'open' | 'verify' | 'forgot' | 'reset';

/** Splits "Full name" into the first and last name Laster stores. */
export function splitName(full: string) {
  const parts = full.trim().split(/\s+/);
  return { firstName: parts[0] ?? '', lastName: parts.slice(1).join(' ') };
}

/**
 * Email and password sign-in, opening an account (verified by the code in
 * the confirmation email) and password reset. The name and phone go into the
 * account's metadata (first_name, last_name, phone); each app creates its own
 * customer or driver record from them after sign-in.
 */
export function AuthScreen({
  supabase,
  appName,
  tagline,
  app,
}: {
  supabase: SupabaseClient;
  appName: string;
  tagline: string;
  app: LogoApp;
}) {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const go = (m: Mode) => {
    setMode(m);
    setError(null);
    setInfo(null);
    setCode('');
  };
  const cleanEmail = email.trim().toLowerCase();

  const signIn = async () => {
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    if (error) {
      if (/confirm/i.test(error.message)) {
        await supabase.auth.resend({ type: 'signup', email: cleanEmail });
        setInfo('Your email is not verified yet. We sent you a new code.');
        setMode('verify');
      } else setError(error.message);
    }
  };

  const openAccount = async () => {
    setError(null);
    if (fullName.trim().length < 2) return setError('Please enter your full name.');
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) return setError('Please enter a valid phone number.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    const { firstName, lastName } = splitName(fullName);
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: { data: { first_name: firstName, last_name: lastName, phone: formatPhone(digits) } },
    });
    if (error) return setError(error.message);
    // Supabase hides existing emails: it "succeeds" with no identities and sends nothing.
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      setMode('signin');
      return setError('That email already has a Laster account (the customer and driver apps share accounts). Sign in with its password instead.');
    }
    if (data.session) return; // email confirmation is off: already signed in
    setInfo(`We sent a 6-digit code to ${cleanEmail}.`);
    setMode('verify');
  };

  const verify = async () => {
    setError(null);
    const { error } = await supabase.auth.verifyOtp({ email: cleanEmail, token: code.trim(), type: 'email' });
    if (error) setError(error.message);
  };

  const forgot = async () => {
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
    if (error) return setError(error.message);
    setInfo(`We sent a code to ${cleanEmail}.`);
    setMode('reset');
  };

  const reset = async () => {
    setError(null);
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    const { error } = await supabase.auth.verifyOtp({ email: cleanEmail, token: code.trim(), type: 'recovery' });
    if (error) return setError(error.message);
    const { error: e2 } = await supabase.auth.updateUser({ password });
    if (e2) setError(e2.message);
  };

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 32, marginBottom: 8 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Row style={{ gap: 12 }}>
            <Logo app={app} size={48} />
            <Text
              style={{ flexShrink: 1, fontSize: 40, fontWeight: '900', color: colors.charcoal, letterSpacing: -1 }}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {appName}
            </Text>
          </Row>
          <T muted>{tagline}</T>
        </View>
        <AccountButton signedIn={false} />
      </Row>

      {info ? <Notice text={info} kind="success" /> : null}
      {error ? <Notice text={error} kind="danger" /> : null}

      {mode === 'signin' && (
        <>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <PasswordField label="Password" value={password} onChangeText={setPassword} autoComplete="password" />
          <Button title="Sign in" onPress={signIn} disabled={!cleanEmail || !password} />
          <Row style={{ justifyContent: 'space-between' }}>
            <Button kind="ghost" small title="Open account" onPress={() => go('open')} />
            <Button kind="ghost" small title="Forgot password?" onPress={() => go('forgot')} />
          </Row>
        </>
      )}

      {mode === 'open' && (
        <>
          <H1>Open account</H1>
          <Field label="Full name" value={fullName} onChangeText={setFullName} autoComplete="name" />
          <Field
            label="Mobile phone"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoComplete="tel"
            hint="Shared with the other person on a haul so you can reach each other."
          />
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <PasswordField label="Password" value={password} onChangeText={setPassword} autoComplete="new-password" hint="At least 8 characters" />
          <Button title="Open account" onPress={openAccount} disabled={!cleanEmail || !password} />
          <Button kind="ghost" small title="I already have an account" onPress={() => go('signin')} />
        </>
      )}

      {mode === 'verify' && (
        <>
          <H1>Verify your email</H1>
          <T muted>We sent an email to {cleanEmail}. Enter the code from it, or tap the link in it and then come back here.</T>
          <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={8} autoComplete="one-time-code" />
          <Button title="Verify code" onPress={verify} disabled={code.trim().length < 6} />
          <Button kind="secondary" title="I tapped the link — sign me in" onPress={signIn} disabled={!password} />
          <Row style={{ justifyContent: 'space-between' }}>
            <Button
              kind="ghost"
              small
              title="Resend code"
              onPress={async () => {
                const { error } = await supabase.auth.resend({ type: 'signup', email: cleanEmail });
                if (error) setError(error.message);
                else setInfo('Code re-sent.');
              }}
            />
            <Button kind="ghost" small title="Back to sign in" onPress={() => go('signin')} />
          </Row>
        </>
      )}

      {mode === 'forgot' && (
        <>
          <H1>Reset password</H1>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <Button title="Send code" onPress={forgot} disabled={!cleanEmail} />
          <Button kind="ghost" small title="Back to sign in" onPress={() => go('signin')} />
        </>
      )}

      {mode === 'reset' && (
        <>
          <H1>Choose a new password</H1>
          <Field label="Code from email" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={8} />
          <PasswordField label="New password" value={password} onChangeText={setPassword} autoComplete="new-password" />
          <Button title="Save password" onPress={reset} disabled={code.trim().length < 6} />
          <Button kind="ghost" small title="Back to sign in" onPress={() => go('signin')} />
        </>
      )}
    </Screen>
  );
}

/** (555) 123-4567 for 10-digit US numbers; anything else is left as typed. */
export function formatPhone(digits: string) {
  const d = digits.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  if (d.length === 10) return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  return digits;
}
