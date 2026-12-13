import React from 'react';
import { SingleSubjectLabRunner } from '../labs/LabShell';
import { ECONOMICS_LAB_META, EconomicsLabModule } from '../labs/economics/EconomicsLabModule';

export const EconomicsLabScreen: React.FC<{ onToast?: (msg: string) => void }> = ({ onToast }) => (
  <SingleSubjectLabRunner meta={ECONOMICS_LAB_META} Component={EconomicsLabModule} onToast={onToast} />
);
