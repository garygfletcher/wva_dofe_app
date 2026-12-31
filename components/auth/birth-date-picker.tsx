import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

// Birthdays are calendar dates. UTC conversion can change the day.
export function calendarDate(value: Date) {
  return [value.getFullYear(), value.getMonth() + 1, value.getDate()]
    .map(part => String(part).padStart(2, '0')).join('-');
}

export default function BirthDatePicker({ value, onChange, disabled, student = false }: {
  value: Date | null;
  onChange: (date: Date) => void;
  disabled: boolean;
  student?: boolean;
}) {
  const [draft, setDraft] = useState<Date | null>(null);
  const label = value ? value.toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
  }) : 'Choose a date of birth';
  return <View style={{ gap: 8 }}>
    <Text style={styles.title}>{student ? 'Student’s' : 'Your'} date of birth (required)</Text>
    <Text style={styles.copy}>Some of our games and other content have age ratings. We use this date to check which are suitable.</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={'Date of birth, ' + label}
      disabled={disabled} style={styles.field}
      onPress={() => setDraft(value ?? new Date(2000, 0, 1, 12))}>
      <Text style={styles.title}>{label}</Text><Text>▼</Text>
    </Pressable>
    {draft && <>
      <DateTimePicker mode="date" display={Platform.OS === 'ios' ? 'spinner' : 'default'}
        value={draft} minimumDate={new Date(1900, 0, 1)} maximumDate={new Date()}
        themeVariant="light" disabled={disabled}
        onChange={(event, date) => {
          if (Platform.OS === 'android') {
            setDraft(null);
            if (event.type === 'set' && date) onChange(date);
          } else if (date) setDraft(date);
        }} />
      {Platform.OS === 'ios' && <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={() => setDraft(null)}><Text style={styles.action}>Cancel</Text></Pressable>
        <Pressable accessibilityRole="button" disabled={disabled} onPress={() => {onChange(draft); setDraft(null);}}>
          <Text style={styles.action}>Use this date</Text>
        </Pressable>
      </View>}
    </>}
  </View>;
}
const styles = StyleSheet.create({
  copy: { color: '#425265', fontSize: 15, lineHeight: 21 },
  title: { color: '#102a43', fontSize: 16, fontWeight: '600', flexShrink: 1 },
  field: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1, borderColor: '#8c9eaa', borderRadius: 8, backgroundColor: 'white', padding: 12 },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  action: { color: '#174a75', fontSize: 16, fontWeight: '700', padding: 12 },
});
