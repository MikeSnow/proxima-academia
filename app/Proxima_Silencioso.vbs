Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
rootDir = fso.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = rootDir
cmd = "node """ & rootDir & "\scripts\standalone-server.mjs"" --app-window"
shell.Run cmd, 0, False
