import React from 'react';
import { SingleSubjectLabRunner } from '../labs/LabShell';
import { MATH_LAB_META, MathLabModule } from '../labs/math/MathLabModule';

export const AppliedMathLabScreen: React.FC<{ onToast?: (msg: string) => void }> = ({ onToast }) => (
  <SingleSubjectLabRunner meta={MATH_LAB_META} Component={MathLabModule} onToast={onToast} />
);
