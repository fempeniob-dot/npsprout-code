import { redirect } from 'next/navigation';

/** The older builder's address. Saved links keep working and open the one website builder. */
export default function OlderBuilderAddress() { redirect('/my-website'); }
