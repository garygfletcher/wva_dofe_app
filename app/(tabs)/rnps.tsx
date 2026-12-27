import { Redirect } from 'expo-router';

// Preserve existing links, but always load the website's current lesson and saved state.
export default function RnpsLesson() {
  return <Redirect href={{ pathname:'/course/[code]', params:{code:'rnps'} }} />;
}
