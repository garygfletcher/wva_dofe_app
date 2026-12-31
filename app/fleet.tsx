import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/contexts/auth-context';
import BoatFields, {
  Button,
  Photo,
  styles as s,
} from '@/components/fleet/boat-fields';
import { boatPayload, emptyBoat, fleetApi } from '@/lib/fleet';

const details = {
  name: 'Boat name',
  type: 'Type or class',
  home_port: 'Home port or mooring',
  build_year: 'Year built',
  builder: 'Builder',
  construction_material: 'Construction',
  length_overall: 'Length overall',
  beam: 'Beam',
  draft: 'Draught',
  national_historic_ships_url: 'National Historic Ships link',
  vessel_website: 'Vessel website',
  adls_website: 'Dunkirk Little Ships link',
};
type Boat = Record<keyof typeof details, string | null> & {
  id: number;
  status: string;
  service_history: string | null;
  notes: string | null;
  activities: Record<string, Record<string, boolean>> | null;
  key_dates: { year: string; event: string }[] | null;
  images: { id: number; url: string; caption: string }[];
  crew: { id: number; email: string; status: string }[];
};
type Fleet = {
  boats: Boat[];
  groups: {
    key: string;
    label: string;
    items: { key: string; label: string }[];
  }[];
};
export default function FleetScreen() {
  const { session, authLoading } = useAuth();
  if (authLoading) return <ActivityIndicator />;
  if (!session || session.user.member_type !== 'custodian')
    return <Redirect href="/(tabs)/account" />;
  return <FleetView token={session.token} key={session.user.id} />;
}
function FleetView({ token }: { token: string }) {
  const [fleet, setFleet] = useState<Fleet | null>(null),
    [draft, setDraft] = useState(emptyBoat),
    [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false),
    pending = useRef(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    try {
      setFleet(await fleetApi<Fleet>(token, '/fleet'));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [token]);
  useEffect(() => {
    void load();
  }, [load]);
  async function submit(
    path: string,
    method: string,
    body?: Record<string, unknown>,
    after?: () => void,
  ) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const result = await fleetApi<{ sent?: boolean }>(
        token,
        path,
        method,
        body,
      );
      after?.();
      if (result.sent === false)
        Alert.alert('Invitation not sent', 'Please resend it from My crew.');
      await load();
    } catch (e) {
      Alert.alert('Please check your request', (e as Error).message);
    } finally {
      setBusy(false);
      pending.current = false;
    }
  }
  return (
    <KeyboardAvoidingView
      style={s.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <Stack.Screen options={{ title: 'My fleet', headerBackTitle: 'Back' }} />
      <ScrollView
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
      >
        {adding ? (
          <>
            <BoatFields boat={draft} change={setDraft} busy={busy} />
            <Button
              title={
                draft.emails.some((e) => e.trim())
                  ? 'Save boat and invite crew'
                  : 'Save boat'
              }
              disabled={busy}
              onPress={() => {
                try {
                  void submit('/fleet', 'POST', boatPayload(draft), () => {
                    setDraft(emptyBoat());
                    setAdding(false);
                  });
                } catch (e) {
                  Alert.alert('Boat details', (e as Error).message);
                }
              }}
            />
            <Button
              title="Cancel"
              light
              disabled={busy}
              onPress={() => {
                setAdding(false);
                setDraft(emptyBoat());
              }}
            />
          </>
        ) : (
          <Button
            title="＋ Add your boat"
            disabled={busy}
            onPress={() => setAdding(true)}
          />
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={s.copy}>
            {error}
          </Text>
        )}
        {(busy || (!fleet && !error)) && <ActivityIndicator />}
        {fleet?.boats.map((boat) => (
          <BoatCard
            key={boat.id}
            boat={boat}
            groups={fleet.groups}
            submit={submit}
            busy={busy}
          />
        ))}
        <Button
          title="Refresh fleet"
          light
          disabled={busy}
          onPress={() => void load()}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
function BoatCard({
  boat,
  groups,
  busy,
  submit,
}: {
  boat: Boat;
  groups: Fleet['groups'];
  busy: boolean;
  submit: (
    path: string,
    method: string,
    body?: Record<string, unknown>,
    after?: () => void,
  ) => Promise<void>;
}) {
  const [section, setSection] = useState(''),
    [edit, setEdit] = useState(boat);
  const [email, setEmail] = useState(''),
    [photo, setPhoto] = useState(''),
    [caption, setCaption] = useState('');
  const path = '/fleet/' + boat.id;
  const dates = edit.key_dates ?? [];
  const input = (
    label: string,
    value: string | null,
    onChangeText: (text: string) => void,
    long = false,
  ) => (
    <View key={label} style={{ gap: 5 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        editable={!busy}
        accessibilityLabel={label}
        style={[s.input, long && { minHeight: 110, textAlignVertical: 'top' }]}
        multiline={long}
        value={value ?? ''}
        onChangeText={onChangeText}
      />
    </View>
  );
  const toggle = (label: string) => (
    <Button
      title={(section === label ? '− ' : '＋ ') + label}
      light
      disabled={busy}
      onPress={() => {
        setSection(section === label ? '' : label);
        setEdit(boat);
      }}
    />
  );
  function save() {
    const changes: Record<string, unknown> = {};
    for (const key of Object.keys(edit) as (keyof Boat)[])
      if (edit[key] !== boat[key]) changes[key] = edit[key];
    void submit(path, 'PATCH', changes, () => setSection(''));
  }
  const invite = (address: string) =>
    void submit(path + '/crew', 'POST', { email: address.trim() }, () =>
      setEmail(''),
    );
  return (
    <View style={s.card}>
      <Text style={s.title}>{boat.name}</Text>
      {boat.images[0]?.url && section !== 'Photo gallery' && (
        <Image
          source={{ uri: boat.images[0].url }}
          style={{ width: '100%', height: 170, borderRadius: 12 }}
        />
      )}
      <Text style={s.copy}>
        {boat.status === 'pending'
          ? 'Details are locked while a write-up is in progress.'
          : 'Complete your vessel profile whenever you’re ready.'}
      </Text>
      {boat.status !== 'pending' && (
        <>
          {toggle('More boat details')}
          {section === 'More boat details' && (
            <>
              {(Object.keys(details) as (keyof typeof details)[]).map((key) =>
                input(details[key], edit[key], (text) =>
                  setEdit({ ...edit, [key]: text }),
                ),
              )}
              <Button title="Save details" disabled={busy} onPress={save} />
            </>
          )}
          {toggle('Wartime service')}
          {section === 'Wartime service' && (
            <>
              {input(
                'Service history',
                edit.service_history,
                (text) => setEdit({ ...edit, service_history: text }),
                true,
              )}
              {groups.map((group) => (
                <View key={group.key} style={{ gap: 10 }}>
                  <Text style={s.label}>{group.label}</Text>
                  {group.items.map((item) => {
                    const selected = !!edit.activities?.[group.key]?.[item.key];
                    return (
                      <Pressable
                        disabled={busy}
                        key={item.key}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        onPress={() =>
                          setEdit({
                            ...edit,
                            activities: {
                              ...edit.activities,
                              [group.key]: {
                                ...edit.activities?.[group.key],
                                [item.key]: !selected,
                              },
                            },
                          })
                        }
                      >
                        <Text style={s.copy}>
                          {selected ? '☑' : '☐'} {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
              <Text style={s.label}>Key dates</Text>
              {dates.map((date, i) => (
                <View key={i} style={{ gap: 6 }}>
                  {input('Year', date.year, (year) =>
                    setEdit({
                      ...edit,
                      key_dates: dates.map((d, j) =>
                        i === j ? { ...d, year } : d,
                      ),
                    }),
                  )}
                  {input('Event', date.event, (event) =>
                    setEdit({
                      ...edit,
                      key_dates: dates.map((d, j) =>
                        i === j ? { ...d, event } : d,
                      ),
                    }),
                  )}
                  <Button
                    title="Remove date"
                    light
                    disabled={busy}
                    onPress={() =>
                      setEdit({
                        ...edit,
                        key_dates: dates.filter((_, j) => j !== i),
                      })
                    }
                  />
                </View>
              ))}
              <Button
                title="Add key date"
                light
                disabled={busy}
                onPress={() =>
                  setEdit({
                    ...edit,
                    key_dates: [...dates, { year: '', event: '' }],
                  })
                }
              />
              {input(
                'Notes',
                edit.notes,
                (text) => setEdit({ ...edit, notes: text }),
                true,
              )}
              <Button
                title="Save wartime service"
                disabled={busy}
                onPress={save}
              />
            </>
          )}
        </>
      )}
      {toggle('Photo gallery')}
      {section === 'Photo gallery' && (
        <>
          {boat.images.map((image) => (
            <View key={image.id}>
              {image.url && (
                <Image
                  source={{ uri: image.url }}
                  style={{ width: '100%', height: 210, borderRadius: 10 }}
                  resizeMode="contain"
                />
              )}
              {!!image.caption && <Text style={s.copy}>{image.caption}</Text>}
            </View>
          ))}
          <Photo busy={busy} value={photo} change={setPhoto} />
          {!!photo && (
            <>
              {input('Caption (optional)', caption, setCaption)}
              <Button
                title="Upload photo"
                disabled={busy}
                onPress={() =>
                  void submit(
                    path + '/photos',
                    'POST',
                    { photo, caption },
                    () => {
                      setPhoto('');
                      setCaption('');
                    },
                  )
                }
              />
            </>
          )}
        </>
      )}
      <Text style={s.title}>My crew</Text>
      {boat.crew.map((crew) => (
        <View key={crew.id}>
          <Text style={s.label}>{crew.email}</Text>
          <Text style={s.copy}>{crew.status}</Text>
          <View style={s.row}>
            {crew.status !== 'Joined' && (
              <Pressable disabled={busy} onPress={() => invite(crew.email)}>
                <Text style={s.link}>Resend invitation</Text>
              </Pressable>
            )}
            <Pressable
              disabled={busy}
              onPress={() =>
                Alert.alert('Remove from crew?', crew.email, [
                  { text: 'Cancel' },
                  {
                    text: 'Remove',
                    style: 'destructive',
                    onPress: () =>
                      void submit('/fleet/crew/' + crew.id, 'DELETE'),
                  },
                ])
              }
            >
              <Text style={s.link}>Remove</Text>
            </Pressable>
          </View>
        </View>
      ))}
      <TextInput
        style={s.input}
        accessibilityLabel="Crew email"
        placeholder="Crew email address"
        autoCapitalize="none"
        keyboardType="email-address"
        autoCorrect={false}
        editable={!busy}
        value={email}
        onChangeText={setEmail}
      />
      <Button
        title="Send invitation"
        disabled={busy || !email.trim()}
        onPress={() => invite(email)}
      />
    </View>
  );
}
