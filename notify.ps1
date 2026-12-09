param(
    [string]$Title,
    [string]$Message,
    [string]$Url
)

# Load assembly for Windows Toast Notifications
[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null

$Template = @"
<toast>
    <visual>
        <binding template="ToastGeneric">
            <text id="1">$Title</text>
            <text id="2">$Message</text>
        </binding>
    </visual>
    <actions>
        <action content="Xem bÃ i Ä‘Äƒng" arguments="$Url" activationType="protocol"/>
    </actions>
</toast>
"@

$Xml = New-Object Windows.Data.Xml.Dom.XmlDocument
$Xml.LoadXml($Template)
$Toast = New-Object Windows.UI.Notifications.ToastNotification $Xml

# Use an AppId that is registered in Windows to display the Toast
$AppId = "Microsoft.Windows.Shell.ExperienceHost"
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($AppId).Show($Toast)
