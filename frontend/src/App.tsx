/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import SkeuomorphicDesk from './components/SkeuomorphicDesk';
import { LanguageProvider } from './i18n';

export default function App() {
  return (
    <LanguageProvider>
      <SkeuomorphicDesk />
    </LanguageProvider>
  );
}
