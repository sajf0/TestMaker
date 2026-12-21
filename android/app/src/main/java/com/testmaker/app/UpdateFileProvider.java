package com.testmaker.app;

import androidx.core.content.FileProvider;

/** Shares a downloaded update with Android's installer (its own class, so it
 * does not clash with the PDF plugin's FileProvider in the manifest). */
public class UpdateFileProvider extends FileProvider {
    public UpdateFileProvider() {
        super(R.xml.update_paths);
    }
}
