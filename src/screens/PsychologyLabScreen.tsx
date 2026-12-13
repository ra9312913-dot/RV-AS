import React from 'react';
import { SingleSubjectLabRunner } from '../labs/LabShell';
import { PSYCHOLOGY_LAB_META, PsychologyLabModule } from '../labs/psychology/PsychologyLabModule';

export const PsychologyLabScreen: React.FC<{ onToast?: (msg: string) => void }> = ({ onToast }) => (
  <SingleSubjectLabRunner meta={PSYCHOLOGY_LAB_META} Component={PsychologyLabModule} onToast={onToast} />
);
