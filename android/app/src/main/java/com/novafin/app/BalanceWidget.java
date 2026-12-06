package com.novafin.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class BalanceWidget extends AppWidgetProvider {
    static final String PREFS = "novafin_widget";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }

    static RemoteViews build(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_balance);
        rv.setTextViewText(R.id.wb_saldo, p.getString("saldo", "—"));
        rv.setTextViewText(R.id.wb_fatura, p.getString("fatura", "Abra o app para atualizar"));
        Intent i = new Intent(ctx, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        rv.setOnClickPendingIntent(R.id.wb_root, PendingIntent.getActivity(ctx, 10, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return rv;
    }

    static void refresh(Context ctx, String saldo, String fatura) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("saldo", saldo).putString("fatura", fatura).apply();
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, BalanceWidget.class));
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }
}
