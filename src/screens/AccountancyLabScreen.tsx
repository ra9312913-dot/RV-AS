import React from 'react';
import { SingleSubjectLabRunner } from '../labs/LabShell';
import { ACCOUNTANCY_LAB_META, AccountancyLabModule } from '../labs/accountancy/AccountancyLabModule';

export const AccountancyLabScreen: React.FC<{ onToast?: (msg: string) => void }> = ({ onToast }) => (
  <SingleSubjectLabRunner meta={ACCOUNTANCY_LAB_META} Component={AccountancyLabModule} onToast={onToast} />
);
