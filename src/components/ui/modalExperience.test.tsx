import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './dialog';
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from './alert-dialog';
import { Sheet, SheetTrigger, SheetContent, SheetTitle, SheetDescription } from './sheet';

describe('shared modal experience', () => {
  it('exposes an accessible close control and restores focus', async () => {
    renderWithProviders(<Dialog><DialogTrigger>Open editor</DialogTrigger><DialogContent><DialogHeader><DialogTitle>Collection editor</DialogTitle><DialogDescription>Update your collection.</DialogDescription></DialogHeader><button>Save</button></DialogContent></Dialog>);
    const user = userEvent.setup();
    const trigger = screen.getByRole('button', {name:'Open editor'});
    await user.click(trigger);
    const dialog = screen.getByRole('dialog',{name:'Collection editor'});
    const close = within(dialog).getByRole('button',{name:'Close'});
    expect(close).toHaveClass('h-11','w-11');
    expect(dialog).toHaveClass('overflow-y-auto','overscroll-contain','rounded-lg');
    await user.click(close);
    await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('keeps explicit close labels for navigation sheets', async () => {
    renderWithProviders(<Sheet><SheetTrigger>Open menu</SheetTrigger><SheetContent closeLabel="Close menu"><SheetTitle>Menu</SheetTitle><SheetDescription>Choose a destination.</SheetDescription></SheetContent></Sheet>);
    const user = userEvent.setup();
    const trigger = screen.getByRole('button',{name:'Open menu'});
    await user.click(trigger);
    expect(screen.getByRole('button',{name:'Close menu'})).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('focuses cancel and does not confirm destructive actions on Escape', async () => {
    const confirm=vi.fn();
    renderWithProviders(<AlertDialog><AlertDialogTrigger>Remove item</AlertDialogTrigger><AlertDialogContent><AlertDialogTitle>Remove from collection?</AlertDialogTitle><AlertDialogDescription>This does not delete the video.</AlertDialogDescription><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={confirm}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>);
    const user=userEvent.setup();
    await user.click(screen.getByRole('button',{name:'Remove item'}));
    expect(screen.getByRole('button',{name:'Cancel'})).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(()=>expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(confirm).not.toHaveBeenCalled();
  });
});
