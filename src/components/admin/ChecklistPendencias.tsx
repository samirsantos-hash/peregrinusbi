import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { XCircle } from "lucide-react";

export function ChecklistPendencias({ pendencias, onClose }: { pendencias: string[]; onClose: () => void }) {
  return (
    <AlertDialog open={pendencias.length > 0} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Faltam informações obrigatórias</AlertDialogTitle>
          <AlertDialogDescription>Volte e preencha os itens abaixo para criar o acesso.</AlertDialogDescription>
        </AlertDialogHeader>
        <ul className="space-y-2">
          {pendencias.map((p) => (
            <li key={p} className="flex items-center gap-2 text-sm"><XCircle className="h-4 w-4 text-destructive" />{p}</li>
          ))}
        </ul>
        <AlertDialogFooter><AlertDialogAction onClick={onClose}>Voltar e preencher</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
