'use client';
// The representative set (M4 shared rules, decision 7). install-smoke copies this file over each starter's own demo
// file (vite src/demo.tsx, next app/demo.tsx, astro src/components/Demo.tsx, react-router app/demo.tsx), so every web
// starter builds, server-renders and hydrates the same set from the packed tarball. The starters keep a small demo
// of their own, so each one builds as committed. ThemeProvider and themeScript come from the starter itself.
import {useState} from 'react';
import '@monoline/css/components/button.css';
import '@monoline/css/components/checkbox.css';
import '@monoline/css/components/dialog.css';
import '@monoline/css/components/dropdown-menu.css';
import '@monoline/css/components/field.css';
import '@monoline/css/components/input.css';
import '@monoline/css/components/popover.css';
import '@monoline/css/components/select.css';
import '@monoline/css/components/slider.css';
import '@monoline/css/components/switch.css';
import '@monoline/css/components/tabs.css';
import '@monoline/css/components/toast.css';
import '@monoline/css/components/tooltip.css';
import {
  Button,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Field,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Toast,
  ToastClose,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  Tooltip,
  TooltipProvider,
} from '@monoline/react';

export function Demo() {
  const [toast, setToast] = useState(false);
  return (
    <div className="flow" style={{padding: 24, maxWidth: 480}}>
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="solid">Open dialog</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hello from Monoline</DialogTitle>
            <DialogDescription>Installed from the packed tarballs.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="line">Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Field label="Email">
        <Input type="email" placeholder="you@example.com" />
      </Field>
      <Switch label="Weekly digest" defaultChecked />
      <Checkbox label="Replies" defaultChecked />
      <Field label="Sync every">
        <Select defaultValue="15">
          <SelectTrigger>
            <SelectValue placeholder="Choose" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="5">5 minutes</SelectItem>
            <SelectItem value="15">15 minutes</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <Tabs defaultValue="one">
        <TabsList aria-label="Sections">
          <TabsTrigger value="one">One</TabsTrigger>
          <TabsTrigger value="two">Two</TabsTrigger>
        </TabsList>
        <TabsContent value="one">First section.</TabsContent>
        <TabsContent value="two">Second section.</TabsContent>
      </Tabs>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="line">Actions</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Rename</DropdownMenuItem>
          <DropdownMenuItem>Duplicate</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <TooltipProvider>
        <Tooltip content="Saved to this device">
          <Button variant="line">Save</Button>
        </Tooltip>
      </TooltipProvider>
      <ToastProvider>
        <Button variant="line" onClick={() => setToast(true)}>
          Show toast
        </Button>
        <Toast open={toast} onOpenChange={setToast}>
          <ToastTitle>Draft saved</ToastTitle>
          <ToastClose />
        </Toast>
        <ToastViewport label="Notifications" />
      </ToastProvider>
      <Slider aria-label="Volume" defaultValue={60} />
    </div>
  );
}
