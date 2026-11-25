import os
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
import plotly.graph_objects as go
from matplotlib.ticker import FuncFormatter


def moeda_brasileira(valor):
    return f"R$ {valor:,.3f}".replace(",", "X").replace(".", ",").replace("X", ".")


caminho_dados = 'docs/USD_BRL_hist.csv'

if not os.path.exists(caminho_dados):
    print(f"Erro: O arquivo de dados '{caminho_dados}' não foi encontrado.")
    print("Certifique-se de que renomeou o arquivo corretamente para 'USD_BRL_hist.csv' dentro da pasta 'docs/'.")
    exit(1)

print(f"Carregando dados de: {caminho_dados}")
df = pd.read_csv(caminho_dados)

df.columns = df.columns.str.strip().str.replace('"', '').str.replace("'", "")

df = df.rename(columns={'Data': 'Data', 'USD_BRL': 'USD_BRL'})

df['Data'] = pd.to_datetime(df['Data'], format='%d.%m.%Y', errors='coerce')

if df['USD_BRL'].dtype == object:
    df['USD_BRL'] = df['USD_BRL'].astype(str).str.replace(',', '.', regex=False)
df['USD_BRL'] = pd.to_numeric(df['USD_BRL'], errors='coerce')

df = df.dropna(subset=['Data', 'USD_BRL'])

df = df.sort_values('Data').reset_index(drop=True)

df['Ano'] = df['Data'].dt.year

meses_abrev = {
    1: '01 - Jan', 2: '02 - Fev', 3: '03 - Mar', 4: '04 - Abr',
    5: '05 - Mai', 6: '06 - Jun', 7: '07 - Jul', 8: '08 - Ago',
    9: '09 - Set', 10: '10 - Out', 11: '11 - Nov', 12: '12 - Dez'
}
df['Mes'] = df['Data'].dt.month.map(meses_abrev)

os.makedirs('graficos', exist_ok=True)

print("Dados carregados e tratados com sucesso.")

print("Gerando Gráfico 1: Linha...")
plt.figure(1, figsize=(10, 5))
plt.plot(df['Data'], df['USD_BRL'], color='#1B365D', linewidth=1.5)
plt.title('Evolução Temporal da Cotação USD/BRL (2010 - 2019)', fontsize=12, fontweight='bold')
plt.xlabel('Data')
plt.ylabel('Cotação (R$)')
plt.grid(True, linestyle=':', alpha=0.6)
plt.tight_layout()
plt.savefig('graficos/01_visualizacao_temporal_linha.png', dpi=300)
print("-> Gráfico de linha salvo com sucesso.")

print("Gerando Gráfico 2: Barras...")
df_ano = df.groupby('Ano')['USD_BRL'].mean().reset_index()

plt.figure(2, figsize=(10, 5.5))
cores_barra = sns.color_palette("coolwarm", len(df_ano))
bars = plt.bar(df_ano['Ano'], df_ano['USD_BRL'], color=cores_barra, width=0.6, edgecolor='#7F8C8D', linewidth=0.5)

plt.title('Média Anual da Cotação USD/BRL (2010 - 2019)', fontsize=12, fontweight='bold')
plt.xlabel('Ano')
plt.ylabel('Cotação Média (R$)')
plt.xticks(df_ano['Ano'])
plt.ylim(0, df_ano['USD_BRL'].max() * 1.15)
plt.gca().yaxis.set_major_formatter(FuncFormatter(lambda valor, _: str(valor).replace('.', ',')))
plt.grid(True, axis='y', linestyle=':', alpha=0.6)

for bar in bars:
    height = bar.get_height()
    plt.text(bar.get_x() + bar.get_width()/2., height + 0.05, moeda_brasileira(height),
             ha='center', va='bottom', fontsize=9, fontweight='bold')

plt.tight_layout()
plt.savefig('graficos/02_estatistica_descritiva_barras.png', dpi=300)
print("-> Gráfico de barras salvo com sucesso.")

print("Gerando Gráfico 3: Treemap...")
df_mes = df.groupby(['Ano', 'Mes'])['USD_BRL'].mean().reset_index()
df_mes.rename(columns={'USD_BRL': 'Média Cotação (R$)'}, inplace=True)

labels = []
ids = []
parents = []
values = []
cores = []
hover = []

for _, linha in df_ano.iterrows():
    ano = int(linha['Ano'])
    media_ano = linha['USD_BRL']
    meses_ano = df_mes[df_mes['Ano'] == ano]
    labels.append(str(ano))
    ids.append(str(ano))
    parents.append("")
    values.append(meses_ano['Média Cotação (R$)'].sum())
    cores.append(media_ano)
    hover.append(f"Ano: {ano}<br>Cotação média: {moeda_brasileira(media_ano)}")

for _, linha in df_mes.iterrows():
    ano = int(linha['Ano'])
    mes = linha['Mes']
    media_mes = linha['Média Cotação (R$)']
    labels.append(mes)
    ids.append(f"{ano}/{mes}")
    parents.append(str(ano))
    values.append(media_mes)
    cores.append(media_mes)
    hover.append(f"Ano: {ano}<br>Mês: {mes}<br>Cotação média: {moeda_brasileira(media_mes)}")

fig = go.Figure(go.Treemap(
    labels=labels,
    ids=ids,
    parents=parents,
    values=values,
    marker=dict(colors=cores, colorscale='RdYlGn_r'),
    customdata=hover,
    hovertemplate='%{customdata}<extra></extra>'
))
fig.update_layout(
    title='Distribuição Hierárquica da Cotação Média (Ano > Mês)',
    margin=dict(t=40, l=10, r=10, b=10)
)
fig.write_image('graficos/03_visualizacao_hierarquica_treemap.png', width=1000, height=600, scale=3)
print("-> Treemap salvo com sucesso.")

print("\nExibindo os gráficos na tela...")
fig.show()
plt.show()

print("Processamento e visualização finalizados.")
