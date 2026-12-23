; Guarda el idioma elegido en el instalador para que la app arranque en ese idioma.
; En instalaciones silenciosas no se escribe, para no pisar el idioma que ya se eligió.
!macro customInstall
  ${IfNot} ${Silent}
    CreateDirectory "$APPDATA\Chaski"
    FileOpen $9 "$APPDATA\Chaski\installer-lang" w
    FileWrite $9 "$LANGUAGE"
    FileClose $9
  ${EndIf}
!macroend
