import { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, Stack } from 'expo-router';
import { styles as s, Button } from '@/components/fleet/boat-fields';
import BirthDatePicker, {
  calendarDate,
} from '@/components/auth/birth-date-picker';
import { useAuth } from '@/contexts/auth-context';
import { saveAuthSession, type AuthSession } from '@/lib/auth';
import { fleetApi, invitationToken } from '@/lib/fleet';
import { WEBSITE_ORIGIN } from '@/lib/course';
import MemberSignIn from '@/components/auth/member-sign-in';

type Invite = { boat: string; email: string; existing: boolean };
export default function JoinCrew() {
  const { session, refreshSession, logout } = useAuth();
  const [url, setUrl] = useState(''),
    [invite, setInvite] = useState<Invite | null>(null);
  const [name, setName] = useState(''),
    [mobile, setMobile] = useState(''),
    [birth, setBirth] = useState<Date | null>(null);
  const [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState(''),
    [terms, setTerms] = useState(false),
    [news, setNews] = useState(false);
  const [busy, setBusy] = useState(false),
    [done, setDone] = useState(false);
  const pending = useRef(false);
  async function submit() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const token = invitationToken(url);
      if (!invite) {
        setInvite(await fleetApi<Invite>(undefined, '/crew/join/' + token));
        return;
      }
      if (
        !session &&
        (!birth ||
          !terms ||
          !name.trim() ||
          !mobile.trim() ||
          !password ||
          password !== confirm)
      )
        throw new Error(
          'Complete the form, check both passwords match and agree to the terms.',
        );
      const result = session
        ? await fleetApi<Pick<AuthSession, 'user'>>(
            session.token,
            '/crew/accept/' + token,
            'POST',
            {},
          )
        : await fleetApi<AuthSession>(
            undefined,
            '/crew/join/' + token,
            'POST',
            {
              name: name.trim(),
              mobile: mobile.trim(),
              date_of_birth: calendarDate(birth!),
              password,
              password_confirmation: confirm,
              terms,
              newsletter_opt_in: news,
            },
          );
      setDone(true);
      setPassword('');
      setConfirm('');
      setUrl('');
      await saveAuthSession({
        user: result.user,
        token: session?.token ?? (result as AuthSession).token,
      });
      await refreshSession();
    } catch (e) {
      Alert.alert('Crew invitation', (e as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const check = (
    label: string,
    checked: boolean,
    change: (v: boolean) => void,
  ) => (
    <Pressable
      style={s.row}
      disabled={busy}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => change(!checked)}
    >
      <Text style={s.title}>{checked ? '☑' : '☐'}</Text>
      <Text style={[s.copy, { flex: 1 }]}>{label}</Text>
    </Pressable>
  );
  const header = (
    <Stack.Screen options={{ title: 'Join a crew', headerBackTitle: 'Back' }} />
  );
  if (!done && invite?.existing && !session)
    return (
      <View style={{ flex: 1 }}>
        {header}
        <Text style={[s.label, { padding: 16 }]}>
          Sign in as {invite.email} to join {invite.boat}.
        </Text>
        <MemberSignIn />
      </View>
    );
  return (
    <KeyboardAvoidingView
      style={s.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      {header}
      <ScrollView
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.card}>
          {done ? (
            <>
              <Text style={s.title}>You’ve joined {invite?.boat}</Text>
              <Button
                title="My Account"
                onPress={() => router.dismissTo('/(tabs)/account')}
              />
            </>
          ) : !invite ? (
            <>
              <Text style={s.title}>Crew invitation</Text>
              <Text style={s.copy}>
                Copy the personal link in your WVA invitation email and paste it
                here.
              </Text>
              <TextInput
                style={s.input}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                accessibilityLabel="Invitation link"
                value={url}
                editable={!busy}
                onChangeText={setUrl}
              />
              <Button
                disabled={busy || !url.trim()}
                title="View invitation"
                onPress={() => void submit()}
              />
            </>
          ) : (
            <>
              <Text style={s.title}>Join the crew of {invite.boat}</Text>
              <Text style={s.label}>Invited email</Text>
              <Text style={s.copy}>{invite.email}</Text>
              {session && session.user.email.toLowerCase() !== invite.email ? (
                <>
                  <Text style={s.copy}>
                    Sign out to use the invited address.
                  </Text>
                  <Button title="Sign out" onPress={() => void logout()} />
                </>
              ) : (
                <>
                  {!session ? (
                    <>
                      <Text style={s.label}>Free Crew membership</Text>
                      <Text style={s.copy}>
                        Your invitation links you to this boat when you
                        register.
                      </Text>
                      <Text style={s.label}>Full name</Text>
                      <TextInput
                        style={s.input}
                        accessibilityLabel="Full name"
                        autoComplete="name"
                        value={name}
                        onChangeText={setName}
                      />
                      <Text style={s.label}>Mobile number</Text>
                      <TextInput
                        style={s.input}
                        accessibilityLabel="Mobile number"
                        keyboardType="phone-pad"
                        autoComplete="tel"
                        value={mobile}
                        onChangeText={setMobile}
                      />
                      <BirthDatePicker
                        disabled={busy}
                        value={birth}
                        onChange={setBirth}
                      />
                      <Text style={s.label}>Password</Text>
                      <TextInput
                        style={s.input}
                        accessibilityLabel="Password"
                        autoComplete="new-password"
                        secureTextEntry
                        value={password}
                        onChangeText={setPassword}
                      />
                      <Text style={s.label}>Confirm password</Text>
                      <TextInput
                        style={s.input}
                        accessibilityLabel="Confirm password"
                        secureTextEntry
                        value={confirm}
                        onChangeText={setConfirm}
                      />
                      <View style={s.row}>
                        <Text
                          style={s.link}
                          onPress={() =>
                            void Linking.openURL(
                              WEBSITE_ORIGIN + '/terms-of-use',
                            )
                          }
                        >
                          Terms of Use
                        </Text>
                        <Text
                          style={s.link}
                          onPress={() =>
                            void Linking.openURL(WEBSITE_ORIGIN + '/privacy')
                          }
                        >
                          Privacy Policy
                        </Text>
                      </View>
                      {check(
                        'I agree to the terms and have read the privacy policy.',
                        terms,
                        setTerms,
                      )}
                      {check(
                        'Send me the WVA newsletter (optional).',
                        news,
                        setNews,
                      )}
                    </>
                  ) : (
                    <Text style={s.copy}>
                      Accept this invitation to link your account to the boat.
                      Friend membership changes to Crew.
                    </Text>
                  )}
                  <Button
                    title={busy ? 'Joining…' : 'Join crew'}
                    disabled={busy}
                    onPress={() => void submit()}
                  />
                </>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
