import { ContactForm } from '../contact';
import { useAuth } from '@/contexts/auth-context';

export default function HelpTab() {
  const { session } = useAuth();
  return <ContactForm key={session?.user.id || 'guest'} tab />;
}
