package com.novafin.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

public class QuickWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) {
            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_quick);
            rv.setOnClickPendingIntent(R.id.w_quick, pi(ctx, "quick", 1));
            rv.setOnClickPendingIntent(R.id.w_saida, pi(ctx, "saida", 2));
            rv.setOnClickPendingIntent(R.id.w_entrada, pi(ctx, "entrada", 3));
            mgr.updateAppWidget(id, rv);
        }
    }

    private PendingIntent pi(Context ctx, String action, int code) {
        Intent i = new Intent(ctx, MainActivity.class);
        i.setAction("com.novafin.app.W_" + action);
        i.putExtra("novafin_action", action);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
