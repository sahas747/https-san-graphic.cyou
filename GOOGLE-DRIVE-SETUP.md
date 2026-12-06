# Google Drive media setup

This build does not upload files to Firebase Storage and does not require Firebase Storage billing.

1. Open Google Drive and upload the image/logo you want to use.
2. Right-click the file and choose **Share**.
3. Under **General access**, choose **Anyone with the link** and set the role to **Viewer**.
4. Copy the link and paste it into the media URL field in the SAN admin dashboard.
5. Save the service, advertisement, or logo.

Supported Drive share-link formats include `drive.google.com/file/d/FILE_ID/view` and `drive.google.com/open?id=FILE_ID`.

If a file is not shared publicly, visitors will not be able to view it.

## Direct upload from this website

Direct browser-to-Drive upload is not enabled in this package. It requires a Google Cloud OAuth Client ID, the Google Drive API enabled, OAuth consent configuration, and the additional Drive file permission. Those project-specific credentials must be configured by the owner. The Drive share-link method works without Firebase Storage.
