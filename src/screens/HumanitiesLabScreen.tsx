import React from 'react';
import { SingleSubjectLabRunner } from '../labs/LabShell';
import { HUMANITIES_LAB_META, HumanitiesLabModule } from '../labs/humanities/HumanitiesLabModule';

export const HumanitiesLabScreen: React.FC<{ onToast?: (msg: string) => void }> = ({ onToast }) => (
  <SingleSubjectLabRunner meta={HUMANITIES_LAB_META} Component={HumanitiesLabModule} onToast={onToast} />
);
