' Nitpick launcher for Windows.
'
' Double-clicking this runs it under wscript.exe, which is a GUI program, so
' Windows never gives it a console and nothing appears on screen. A .bat cannot
' do that: cmd.exe is a console program, so Windows creates a console window for
' it before the first line of the batch file is even read.
Option Explicit

Dim fso, sh, base, script, pyw
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")

base = fso.GetParentFolderName(WScript.ScriptFullName)
script = fso.BuildPath(base, "nitpick.py")

If Not fso.FileExists(script) Then
  MsgBox "nitpick.py is missing." & vbCrLf & vbCrLf & _
         "Keep Start Nitpick.vbs in the same folder as nitpick.py.", 48, "Nitpick"
  WScript.Quit 1
End If

pyw = FindPythonw()
If pyw = "" Then
  MsgBox "Nitpick needs Python, and this PC does not have it." & vbCrLf & vbCrLf & _
         "Open the Microsoft Store, search for ""Python 3"", install it," & vbCrLf & _
         "then run Start Nitpick again.", 48, "Nitpick"
  WScript.Quit 1
End If

sh.CurrentDirectory = base
' 0 hides the window, False means do not wait. pythonw.exe has no console at all,
' so the engine runs with nothing on screen but the app window it opens itself.
sh.Run """" & pyw & """ """ & script & """", 0, False

' pythonw.exe runs Python with no console. python.exe would open one.
Function FindPythonw()
  Dim env, dirs, i, hit
  FindPythonw = ""
  Set env = sh.Environment("PROCESS")

  ' whatever is already on PATH: covers python.org and Microsoft Store installs
  dirs = Split(env("PATH"), ";")
  For i = 0 To UBound(dirs)
    If Len(Trim(dirs(i))) > 0 Then
      hit = fso.BuildPath(Trim(dirs(i)), "pythonw.exe")
      If fso.FileExists(hit) Then
        FindPythonw = hit
        Exit Function
      End If
    End If
  Next

  ' the Python launcher, which the installer puts in the Windows folder
  hit = fso.BuildPath(env("WINDIR"), "pyw.exe")
  If fso.FileExists(hit) Then
    FindPythonw = hit
    Exit Function
  End If

  ' and the usual install roots, for a Python never added to PATH
  FindPythonw = SearchRoot(fso.BuildPath(env("LOCALAPPDATA"), "Programs\Python"))
  If FindPythonw = "" Then FindPythonw = SearchRoot(env("ProgramFiles"))
  If FindPythonw = "" Then FindPythonw = SearchRoot(env("ProgramFiles(x86)"))
End Function

' One level down a root, looking for a PythonNNN folder with pythonw.exe in it.
Function SearchRoot(root)
  Dim fld, child, hit
  SearchRoot = ""
  If Len(root) = 0 Then Exit Function
  On Error Resume Next
  If Not fso.FolderExists(root) Then Exit Function
  Set fld = fso.GetFolder(root)
  If Err.Number <> 0 Then Exit Function
  For Each child In fld.SubFolders
    If LCase(Left(child.Name, 6)) = "python" Then
      hit = fso.BuildPath(child.Path, "pythonw.exe")
      If fso.FileExists(hit) Then
        SearchRoot = hit
        Exit Function
      End If
    End If
  Next
End Function
