import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { uploadOwnFile, type PickedFile } from '@/api/files';
import { FileField } from './file-field';

jest.mock('@/api/files', () => ({ uploadOwnFile: jest.fn() }));

const FILE: PickedFile = { uri: 'file:///talk.pdf', name: 'talk.pdf', mimeType: 'application/pdf' };

async function choose(pick: () => Promise<PickedFile | null>) {
  const onBusy = jest.fn();
  const onChange = jest.fn();
  await render(
    <FileField
      label="Abstract"
      uploaded={false}
      pickers={[{ title: 'Choose a PDF', pick }]}
      onChange={onChange}
      onBusy={onBusy}
    />,
  );
  await fireEvent.press(screen.getByText('Choose a PDF'));
  return { onBusy, onChange };
}

it('reports the start and the end of an upload', async () => {
  jest.mocked(uploadOwnFile).mockResolvedValue('file-1');
  const { onBusy, onChange } = await choose(async () => FILE);
  await waitFor(() => expect(onBusy.mock.calls).toEqual([[true], [false]]));
  expect(onChange).toHaveBeenCalledWith('file-1');
});

it('reports the end of an upload that failed', async () => {
  jest.mocked(uploadOwnFile).mockRejectedValue(new Error('no'));
  const { onBusy } = await choose(async () => FILE);
  await waitFor(() => expect(onBusy.mock.calls).toEqual([[true], [false]]));
});

// A form counts the uploads under way, so an end without a start would let it be sent too early.
it('reports nothing when no file was chosen or it could not be opened', async () => {
  expect((await choose(async () => null)).onBusy).not.toHaveBeenCalled();
  const failed = await choose(async () => {
    throw new Error('no');
  });
  await screen.findByText("This file couldn't be opened. Choose another one.");
  expect(failed.onBusy).not.toHaveBeenCalled();
});
