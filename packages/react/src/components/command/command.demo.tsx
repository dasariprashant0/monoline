import {useState} from 'react';
import type {Demo} from '../../demo';
import {Command, type CommandItem} from './command';

const actions: Omit<CommandItem, 'onSelect'>[] = [
  {id: 'new', label: 'New file', group: 'File', hint: 'N'},
  {id: 'open', label: 'Open file', group: 'File', hint: 'O', keywords: ['browse']},
  {id: 'save', label: 'Save', group: 'File', hint: 'S'},
  {id: 'theme', label: 'Switch theme', group: 'View', keywords: ['dark', 'light']},
  {id: 'zoom', label: 'Zoom in', group: 'View'},
  {id: 'help', label: 'Open help'},
];

function Palette() {
  const [status, setStatus] = useState('');
  const items: CommandItem[] = actions.map((a) => ({...a, onSelect: () => setStatus(`Ran: ${a.label}.`)}));
  return (
    <>
      <Command
        shortcut="mod+j"
        items={items}
        trigger={
          <button type="button" className="btn btn-line">
            Open palette
          </button>
        }
      />
      <p role="status">{status}</p>
    </>
  );
}

export const demos: Demo[] = [
  {
    title: 'Palette',
    description: 'Press Ctrl or Cmd + J, or use the button. The docs search already owns Ctrl or Cmd + K.',
    render: () => <Palette />,
  },
];
