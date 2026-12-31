import BoatFields from '@/components/fleet/boat-fields';
import {emptyBoat,boatPayload,photoBody} from '@/lib/fleet';
import { router } from 'expo-router';
import BirthDatePicker, { calendarDate } from './birth-date-picker';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Apple from 'expo-apple-authentication';
import { GoogleSigninButton } from '@react-native-google-signin/google-signin';
import { Ionicons } from '@expo/vector-icons';
import { saveAuthSession } from '@/lib/auth';
import { useAuth } from '@/contexts/auth-context';
import {
  clearAppleDraft,
  identify,
  MemberError,
  request,
  type Pending,
  type Result,
} from '@/lib/native-sign-in';
import { API_BASE_URL } from '@/lib/api';

const groups = [
  [
    'Association membership',
    [
      [
        'friend',
        'Friend',
        'Support the fleet, volunteer or share a story.',
        'heart-outline',
      ],
      [
        'custodian',
        'Custodian',
        'I own or care for a vessel, archive or collection.',
        'boat-outline',
      ],
      ['crew', 'Crew', 'I’m crew on a registered vessel.', 'people-outline'],
      [
        'heritage',
        'Heritage',
        'I research history or share specialist skills.',
        'book-outline',
      ],
    ],
  ],
  [
    'Duke of Edinburgh’s Award',
    [
      [
        'guardian',
        'Parent or guardian',
        'Invite a student and manage their access.',
        'people-outline',
      ],
      [
        'sea_skills_participant',
        'Student',
        'Take the Skills course with guardian approval.',
        'school-outline',
      ],
    ],
  ],
] as const;
const site = new URL(API_BASE_URL).origin;
type Settings = {
  providers: string[];
  guardian: string;
  registrations: boolean;
};
type Screen = 'login' | 'options' | 'register' | 'link' | 'code';

function Check({
  label,
  on,
  change,
}: {
  label: string;
  on: boolean;
  change: (value: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      onPress={() => change(!on)}
      style={s.row}
    >
      <Ionicons
        name={on ? 'checkbox' : 'square-outline'}
        size={24}
        color="#123554"
      />
      <Text style={s.copy}>{label}</Text>
    </Pressable>
  );
}
export default function MemberSignIn({ lesson = false }: { lesson?: boolean }) {
  const { authLoading, login, refreshSession } = useAuth();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [screen, setScreen] = useState<Screen>('login');
  const [pending, setPending] = useState<Pending | null>(null);
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [name, setName] = useState('');
  const [familyEmail, setFamilyEmail] = useState('');
  const [boat,setBoat]=useState(emptyBoat);
  const [birthDate, setBirthDate] = useState<Date | null>(null);
  const [mobile, setMobile] = useState(''),
    [role, setRole] = useState(''),
    [code, setCode] = useState('');
  const [terms, setTerms] = useState(false),
    [newsletter, setNewsletter] = useState(false),
    [guardian, setGuardian] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [apple, setApple] = useState(Platform.OS === 'android');
  const scroll = useRef<ScrollView>(null),
    active = useRef(false);
  useEffect(() => {
    if (Platform.OS === 'ios')
      Apple.isAvailableAsync()
        .then(setApple)
        .catch(() => setApple(false));
    request<Settings>('native/options')
      .then(setSettings)
      .catch(() =>
        setError(
          'Could not load membership options. Check your connection and retry.',
        ),
      );
  }, []);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [screen]);
  const reset = (next: Screen) => {
    setScreen(next);
    setPending(null);
    setName('');
    setEmail('');
    setMobile('');
    setBirthDate(null);
    setFamilyEmail('');
    setBoat(emptyBoat());
    setRole('');
    setCode('');
    setPassword('');
    setTerms(false);
    setNewsletter(false);
    setGuardian(false);
    setError('');
  };
  const run = async (task: () => Promise<Result | null | void>) => {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await task();
      if (!result) return;
      if ('token' in result && result.token && result.user?.id) {
        await saveAuthSession(result);
        await clearAppleDraft();
        await refreshSession();
        if ((screen === 'register' || screen === 'code') &&
            (result.user.member_type === 'guardian' || result.user.member_type === 'sea_skills_participant')) {
          router.push('/family');
        } else if ((screen === 'register' || screen === 'code') && result.user.member_type === 'custodian') {
          router.push('/fleet');
        }
        return;
      }
      if (!('step' in result) || !result.ticket)
        throw new MemberError('Please start sign-in again.');
      setPending(result);
      setScreen(result.step);
      setEmail(result.email || '');
      setName(result.name || '');
      setPassword('');
      setCode('');
    } catch (e) {
      if ((e as { code?: string })?.code !== 'ERR_REQUEST_CANCELED')
        setError(
          e instanceof MemberError
            ? e.message
            : 'Unable to connect. Please check your connection and try again.',
        );
    } finally {
      active.current = false;
      setBusy(false);
    }
  };
  const submit = () =>
    run(async () => {
      const ticket = pending?.ticket;
      if (screen === 'login') {
        try {
          await login({ email: email.trim(), password });
        } catch (e) {
          throw new MemberError(
            e instanceof Error ? e.message : 'Sign-in failed.',
          );
        }
        return;
      }
      if (screen === 'link')
        return request<Result>('native/link', {
          ticket,
          email: email.trim(),
          password,
        });
      if (screen === 'code')
        return request<Result>('native/code', { ticket, code: code.trim() });
      if (!role) throw new MemberError('Choose your membership type.');
      if (!birthDate) throw new MemberError('Choose your date of birth.');
      if (!mobile.trim()) throw new MemberError('Enter your mobile number.');
      if (!terms || (role === 'guardian' && !guardian))
        throw new MemberError(
          'Please review and tick the required agreements.',
        );
      const contact = familyEmail.trim().toLowerCase();
      const familyField = role === 'guardian' ? 'student_email' : role === 'sea_skills_participant' ? 'guardian_email' : null;
      if (familyField && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact))
        throw new MemberError(role === 'guardian' ? 'Enter the student’s email address.' : 'Enter your parent or guardian’s email address.');
      if (familyField && contact === email.trim().toLowerCase())
        throw new MemberError('The student and their parent or guardian need different email addresses.');
      let vessel = {};
      if(role==='custodian'){
        try{vessel=boatPayload(boat)}catch(error){throw new MemberError((error as Error).message)}
      }
      const details = {
        ...vessel,
        ...(familyField ? { [familyField]: contact } : {}),
        ticket,
        email: email.trim(),
        name: name.trim(),
        mobile: mobile.trim(),
        date_of_birth: calendarDate(birthDate),
        member_type: role,
        terms,
        newsletter_opt_in: newsletter,
        guardian_content_acknowledgement: guardian,
        ...(!pending ? { password } : {}),
      };
      return request<Result>('native/register',details,role==='custodian'&&boat.photo?photoBody(details,'boat_photo'):undefined);
    });
  const policy = (path: string, label: string) => (
    <Pressable
      accessibilityRole="link"
      onPress={() =>
        Linking.openURL(site + path).catch(() =>
          setError('Unable to open this page.'),
        )
      }
    >
      <Text style={s.link}>{label}</Text>
    </Pressable>
  );
  const first = screen === 'login' || screen === 'options';
  const joining = screen === 'register';
  const nameLocked = Boolean(joining && pending?.name?.trim());
  const emailLocked = Boolean(
    joining &&
    (pending?.fixed || (pending?.appleRegistration && pending.email?.trim())),
  );
  if (authLoading)
    return (
      <SafeAreaView edges={lesson ? ['bottom'] : ['top']} style={s.screen}>
        <ActivityIndicator />
      </SafeAreaView>
    );
  return (
    <SafeAreaView edges={lesson ? ['bottom'] : ['top']} style={s.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scroll}
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={s.card}>
            <Text style={s.brand}>WARTIME VESSELS ASSOCIATION</Text>
            <Text style={s.title}>
              {
                {
                  login: lesson ? 'Sign in to start this lesson' : 'My Account',
                  options: 'Join WVA for free',
                  register: 'Choose your membership',
                  link: 'Link your WVA account',
                  code: 'Check your email',
                }[screen]
              }
            </Text>
            {first ? (
              <View style={s.row}>
                {(['login', 'options'] as const).map((key) => (
                  <Pressable
                    key={key}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityState={{ selected: key === screen }}
                    onPress={() => reset(key)}
                    style={[s.mode, key === screen && s.selected]}
                  >
                    <Text style={[s.bold, key === screen && s.white]}>
                      {key === 'login' ? 'Sign in' : 'Register'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <Pressable disabled={busy} onPress={() => reset('login')}>
                <Text style={s.link}>‹ Back to sign in</Text>
              </Pressable>
            )}
            {first && <Pressable disabled={busy} accessibilityRole="button" onPress={()=>router.push('/join-crew')}><Text style={s.link}>Invited to a boat? Join a crew</Text></Pressable>}
            {first && !settings && !busy && !!error && (
              <Pressable
                onPress={() =>
                  run(async () => {
                    setSettings(await request<Settings>('native/options'));
                  })
                }
              >
                <Text style={s.link}>Retry membership options</Text>
              </Pressable>
            )}
            {first && (screen === 'login' || settings?.registrations) && (
              <View style={{ gap: 8 }} pointerEvents={busy ? 'none' : 'auto'}>
                {apple &&
                  settings?.providers.includes('apple') &&
                  (Platform.OS === 'ios' ? (
                    <Apple.AppleAuthenticationButton
                      buttonType={
                        screen === 'login'
                          ? Apple.AppleAuthenticationButtonType.SIGN_IN
                          : Apple.AppleAuthenticationButtonType.SIGN_UP
                      }
                      buttonStyle={Apple.AppleAuthenticationButtonStyle.BLACK}
                      cornerRadius={8}
                      style={{ height: 50 }}
                      onPress={() => run(() => identify('apple'))}
                    />
                  ) : (
                    <Pressable
                      style={[s.button, { backgroundColor: 'black' }]}
                      onPress={() => run(() => identify('apple'))}
                    >
                      <Text style={[s.bold, s.white]}>Continue with Apple</Text>
                    </Pressable>
                  ))}
                {Platform.OS !== 'web' &&
                  settings?.providers.includes('google') && (
                    <GoogleSigninButton
                      size={GoogleSigninButton.Size.Wide}
                      color={GoogleSigninButton.Color.Light}
                      style={{ width: '100%', height: 54 }}
                      disabled={busy}
                      onPress={() => run(() => identify('google'))}
                    />
                  )}
              </View>
            )}
            {screen === 'options' &&
              settings &&
              (settings.registrations ? (
                <Pressable
                  disabled={busy}
                  style={s.button}
                  onPress={() => reset('register')}
                >
                  <Text style={s.bold}>Register with email</Text>
                </Pressable>
              ) : (
                <Text>Registrations are currently closed.</Text>
              ))}
            {joining && (
              <>
                {pending && (
                  <Pressable
                    disabled={busy}
                    onPress={() => {
                      setScreen('link');
                      setError('');
                    }}
                  >
                    <Text style={s.link}>
                      Already a member? Link an existing account
                    </Text>
                  </Pressable>
                )}
                {groups.map(([heading, items], i) => (
                  <View key={heading} style={{ gap: 8 }}>
                    <View style={s.row}>
                      {i === 1 && (
                        <Image
                          source={{
                            uri: 'https://wartime-vessels-association.s3.eu-west-2.amazonaws.com/images/AAP-logos/DofE_AAP_logo_black.png',
                          }}
                          style={{ width: 32, height: 50 }}
                          resizeMode="contain"
                          accessibilityLabel="DofE Approved Activity Provider"
                        />
                      )}
                      <Text style={[s.bold, { flex: 1 }]}>{heading}</Text>
                    </View>
                    {items.map(([key, title, hint, icon]) => (
                      <Pressable
                        key={key}
                        disabled={busy}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: role === key }}
                        onPress={() => {
                          if (key !== role) setFamilyEmail('');
                          setRole(key);
                          setGuardian(false);
                        }}
                        style={[s.row, s.choice, role === key && s.checked]}
                      >
                        <Ionicons name={icon} size={24} color="#123554" />
                        <View style={{ flex: 1 }}>
                          <Text style={s.bold}>{title}</Text>
                          <Text style={s.copy}>{hint}</Text>
                        </View>
                        <Ionicons
                          name={
                            role === key
                              ? 'radio-button-on'
                              : 'radio-button-off'
                          }
                          size={23}
                          color="#123554"
                        />
                      </Pressable>
                    ))}
                  </View>
                ))}
                {role==='custodian'&&<BoatFields busy={busy} boat={boat} change={setBoat}/>}
                {role === 'guardian' && <Text style={s.copy}>Next, record a short verification video. Once a director approves it, confirm the student’s details and consent to send their invitation.</Text>}
                {role === 'sea_skills_participant' && <Text style={s.copy}>Use your own details. After joining, confirm your parent or guardian’s details and complete verification together.</Text>}
                <Text style={s.bold}>
                  {nameLocked ? 'Full name (read-only)' : 'Full name'}
                </Text>
                <TextInput
                  style={[s.input, nameLocked && s.readOnly]}
                  editable={!busy && !nameLocked}
                  autoComplete="name"
                  autoCapitalize="words"
                  placeholder="Your full name"
                  value={name}
                  onChangeText={setName}
                />
                <BirthDatePicker value={birthDate} onChange={setBirthDate} disabled={busy} />
                <Text style={s.bold}>Mobile number (required)</Text>
                <TextInput
                  style={s.input}
                  keyboardType="phone-pad"
                  autoComplete={Platform.OS === 'ios' ? undefined : 'tel'}
                  textContentType={
                    Platform.OS === 'ios' ? 'telephoneNumber' : undefined
                  }
                  placeholder="07700 900123 or +44…"
                  value={mobile}
                  onChangeText={setMobile}
                />
              </>
            )}
            {screen === 'link' && (
              <Text style={s.copy}>
                Enter your existing WVA email and password once to keep your
                progress and link this sign-in.
              </Text>
            )}
            {screen === 'code' && (
              <>
                <Text style={s.copy}>
                  Enter the six-digit code sent to {email}.
                </Text>
                <TextInput
                  style={s.input}
                  autoComplete="one-time-code"
                  keyboardType="number-pad"
                  value={code}
                  maxLength={6}
                  onChangeText={setCode}
                />
              </>
            )}
            {screen !== 'options' && screen !== 'code' && (
              <>
                <Text style={s.bold}>
                  {joining && role === 'guardian' ? 'Your email address' : joining && role === 'sea_skills_participant' ? 'Your student email' : 'Email'}{emailLocked ? ' (read-only)' : ''}
                </Text>
                <TextInput
                  style={[s.input, emailLocked && s.readOnly]}
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  editable={!busy && !emailLocked}
                  value={email}
                  onChangeText={setEmail}
                />
                {joining && pending?.appleRegistration && !pending.fixed && (
                  <Text>We’ll send a code to verify this email address.</Text>
                )}
                {joining && (role === 'guardian' || role === 'sea_skills_participant') && (
                  <>
                    <Text style={s.bold}>{role === 'guardian' ? 'Student’s email address' : 'Parent or guardian’s email address'}</Text>
                    <TextInput style={s.input} autoComplete="off" autoCapitalize="none" autoCorrect={false}
                      keyboardType="email-address" editable={!busy} maxLength={255}
                      accessibilityLabel={role === 'guardian' ? 'Student email' : 'Parent or guardian email'}
                      value={familyEmail} onChangeText={setFamilyEmail} />
                  </>
                )}
                {(!joining || !pending) && (
                  <>
                    <Text style={s.bold}>
                      {joining ? 'Create a password' : 'Password'}
                    </Text>
                    <TextInput
                      style={s.input}
                      secureTextEntry
                      autoComplete={
                        joining ? 'new-password' : 'current-password'
                      }
                      value={password}
                      onChangeText={setPassword}
                    />
                  </>
                )}
              </>
            )}
            {joining && (
              <>
                <View style={s.row}>
                  {policy('/terms-of-use', 'Terms of Use')}
                  {policy('/privacy', 'Privacy Policy')}
                </View>
                <Check
                  label="I agree to the Terms of Use and have read the Privacy Policy. WVA may contact me about my membership."
                  on={terms}
                  change={setTerms}
                />
                <Check
                  label="Email me Small Craft Signals, the WVA newsletter with volunteer opportunities and maritime heritage updates (optional)."
                  on={newsletter}
                  change={setNewsletter}
                />
                {role === 'guardian' && settings && (
                  <>
                    {policy('/dofe', 'Review the DofE programme')}
                    <Check
                      label={settings.guardian}
                      on={guardian}
                      change={setGuardian}
                    />
                  </>
                )}
              </>
            )}
            {!!error && (
              <Text accessibilityRole="alert" style={{ color: '#982031' }}>
                {error}
              </Text>
            )}
            {busy ? (
              <ActivityIndicator />
            ) : (
              screen !== 'options' && (
                <Pressable
                  accessibilityRole="button"
                  style={s.button}
                  onPress={submit}
                >
                  <Text style={s.bold}>
                    {
                      {
                        login: 'Sign in',
                        link: 'Link and sign in',
                        register: 'Continue',
                        code: 'Verify and join',
                      }[screen]
                    }
                  </Text>
                </Pressable>
              )
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#ede6d7' },
  content: { flexGrow: 1, padding: 16, justifyContent: 'center' },
  card: {
    backgroundColor: '#fffdf8',
    padding: 20,
    borderRadius: 18,
    gap: 13,
    maxWidth: 550,
    width: '100%',
    alignSelf: 'center',
  },
  brand: {
    fontSize: 11,
    color: '#785620',
    letterSpacing: 1,
    fontWeight: '700',
  },
  title: { fontSize: 26, fontWeight: '800', color: '#102a43' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mode: {
    flex: 1,
    alignItems: 'center',
    padding: 13,
    backgroundColor: '#eee9df',
    borderRadius: 9,
  },
  selected: { backgroundColor: '#102a43' },
  white: { color: 'white' },
  bold: { color: '#102a43', fontSize: 16, fontWeight: '700' },
  copy: { color: '#425265', fontSize: 15, lineHeight: 21, flexShrink: 1 },
  link: {
    color: '#174a75',
    textDecorationLine: 'underline',
    paddingVertical: 6,
  },
  choice: {
    padding: 12,
    borderWidth: 1,
    borderColor: '#bfccd2',
    borderRadius: 12,
  },
  checked: { backgroundColor: '#e1eff8', borderColor: '#16476d' },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#edc672',
    minHeight: 50,
    borderRadius: 9,
  },
  readOnly: { backgroundColor: '#edf2f5', borderColor: '#c6d1d9' },
  input: {
    borderWidth: 1,
    borderColor: '#8c9eaa',
    borderRadius: 8,
    backgroundColor: 'white',
    color: '#102a43',
    padding: 12,
    fontSize: 16,
    minHeight: 48,
  },
});
