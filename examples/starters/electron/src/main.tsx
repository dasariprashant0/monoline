import './smoke'; // first, so it sees <html> before React renders; empty unless built with VITE_MONOLINE_SMOKE=1
import {StrictMode, useState} from 'react';
import {createRoot} from 'react-dom/client';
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
  ThemeProvider,
  Toast,
  ToastClose,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  Tooltip,
  TooltipProvider,
} from '@monoline/react';
import '@monoline/css'; // every stylesheet; or core.css plus one file per component you use

function App() {
  const [saved, setSaved] = useState(false);
  return (
    <ThemeProvider accent="teal">
      <TooltipProvider>
        <ToastProvider label="Notifications">
          <main style={{display: 'grid', gap: 'var(--s5)', maxWidth: 480, padding: 'var(--s6)'}}>
            <Field label="Email" hint="We never share it.">
              <Input type="email" placeholder="you@example.com" />
            </Field>
            <Field label="Sync every">
              <Select defaultValue="15">
                <SelectTrigger>
                  <SelectValue placeholder="Choose" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5 minutes</SelectItem>
                  <SelectItem value="15">15 minutes</SelectItem>
                  <SelectItem value="60">Hour</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Switch label="Launch at login" defaultChecked />
            <Checkbox label="Send a weekly digest" />
            <Slider aria-label="Volume" defaultValue={60} />
            <Tabs defaultValue="general">
              <TabsList aria-label="Settings">
                <TabsTrigger value="general">General</TabsTrigger>
                <TabsTrigger value="advanced">Advanced</TabsTrigger>
              </TabsList>
              <TabsContent value="general">General settings.</TabsContent>
              <TabsContent value="advanced">Advanced settings.</TabsContent>
            </Tabs>
            <div style={{display: 'flex', flexWrap: 'wrap', gap: 'var(--s3)'}}>
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="solid">Open dialog</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Hello from Monoline</DialogTitle>
                    <DialogDescription>Installed from npm packages, running in a desktop shell.</DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="line">Close</Button>
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="line">Actions</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem>Rename</DropdownMenuItem>
                  <DropdownMenuItem>Duplicate</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Tooltip content="Saved on this device">
                <Button variant="line" onClick={() => setSaved(true)}>
                  Save draft
                </Button>
              </Tooltip>
            </div>
          </main>
          <Toast open={saved} onOpenChange={setSaved}>
            <ToastTitle>Draft saved</ToastTitle>
            <ToastClose />
          </Toast>
          <ToastViewport />
        </ToastProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
