import { useLocalSearchParams } from 'expo-router';
import { ProgramBuilder } from '@/ui/programs/ProgramBuilder';

export default function EditProgram() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProgramBuilder key={id} programId={id} />;
}
